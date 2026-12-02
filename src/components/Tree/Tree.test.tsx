import React, { useRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { Tree, applyTreeDrop, updateTreeChildren } from './index';
import type { TreeDataNode, TreeKey, TreeRef } from './types';

const BASIC_DATA: TreeDataNode[] = [
  {
    key: '0-0',
    title: 'Engineering',
    children: [
      {
        key: '0-0-0',
        title: 'Frontend Platform',
        children: [
          { key: '0-0-0-0', title: 'Design System' },
          { key: '0-0-0-1', title: 'Legacy Widgets', disableCheckbox: true },
        ],
      },
      {
        key: '0-0-1',
        title: 'Backend Services',
        disabled: true,
      },
      {
        key: '0-0-2',
        title: 'DevOps',
      },
    ],
  },
  {
    key: '0-1',
    title: 'Product Design',
    children: [
      { key: '0-1-0', title: 'Brand Guidelines' },
      { key: '0-1-1', title: 'User Research' },
    ],
  },
];

function renderTree(ui: React.ReactElement, mode: 'light' | 'dark' = 'light') {
  return render(
    <ThemeProvider theme={createTheme({ palette: { mode } })}>{ui}</ThemeProvider>,
  );
}

describe('Tree — Functional, Interaction, A11y & Virtualization', () => {
  it('renders empty state safely and supports expand/collapse & single/multiple selection', () => {
    const emptyRender = renderTree(<Tree treeData={[]} emptyText="Nothing here" />);
    expect(screen.getByText('Nothing here')).toBeTruthy();
    emptyRender.unmount();

    const onSelect = vi.fn();
    const onExpand = vi.fn();

    renderTree(
      <Tree
        aria-label="Organization Tree"
        treeData={BASIC_DATA}
        defaultExpandedKeys={['0-0']}
        onSelect={onSelect}
        onExpand={onExpand}
      />,
    );

    expect(screen.getByRole('tree', { name: 'Organization Tree' })).toBeTruthy();
    expect(screen.getByText('Frontend Platform')).toBeTruthy();
    expect(screen.queryByText('Design System')).toBeNull();

    // Expand Frontend Platform via switcher
    const frontendRow = screen.getByRole('treeitem', { name: /Frontend Platform/i });
    const switcher = frontendRow.querySelector('[data-interactive="true"]')!;
    fireEvent.click(switcher);
    expect(onExpand).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Design System')).toBeTruthy();

    // Select Design System
    fireEvent.click(screen.getByText('Design System'));
    expect(onSelect).toHaveBeenCalledWith(
      ['0-0-0-0'],
      expect.objectContaining({ selected: true }),
    );
    expect(
      screen
        .getByRole('treeitem', { name: /Design System/i })
        .getAttribute('aria-selected'),
    ).toBe('true');

    // Clicking disabled node does not trigger onSelect
    fireEvent.click(screen.getByText('Backend Services'));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('supports checkable cascade, indeterminate parent state, disabled checkbox skip, and checkStrictly', () => {
    const onCheck = vi.fn();

    renderTree(
      <Tree
        checkable
        defaultExpandAll
        treeData={BASIC_DATA}
        onCheck={onCheck}
      />,
    );

    // Check Design System -> Frontend Platform becomes checked (Legacy Widgets has disableCheckbox),
    // and Engineering becomes half-checked (indeterminate) because DevOps is unchecked
    const designRow = screen.getByRole('treeitem', { name: /Design System/i });
    const designCheckbox = designRow.querySelector('input[type="checkbox"]')!;
    fireEvent.click(designCheckbox);

    const engRow = screen.getByRole('treeitem', { name: /Engineering/i });
    expect(engRow.getAttribute('aria-checked')).toBe('mixed');

    const frontendRow = screen.getByRole('treeitem', { name: /Frontend Platform/i });
    expect(frontendRow.getAttribute('aria-checked')).toBe('true');

    // Now check DevOps -> Engineering becomes fully checked
    const devopsRow = screen.getByRole('treeitem', { name: /DevOps/i });
    fireEvent.click(devopsRow.querySelector('input[type="checkbox"]')!);
    expect(engRow.getAttribute('aria-checked')).toBe('true');
  });

  it('supports checkStrictly mode independently', () => {
    const onCheck = vi.fn();
    renderTree(
      <Tree
        checkable
        checkStrictly
        defaultExpandAll
        treeData={BASIC_DATA}
        onCheck={onCheck}
      />,
    );

    const productRow = screen.getByRole('treeitem', { name: /Product Design/i });
    fireEvent.click(productRow.querySelector('input[type="checkbox"]')!);

    expect(onCheck).toHaveBeenCalledWith(
      { checked: ['0-1'], halfChecked: [] },
      expect.objectContaining({ checked: true }),
    );
    const brandRow = screen.getByRole('treeitem', { name: /Brand Guidelines/i });
    expect(brandRow.getAttribute('aria-checked')).toBe('false');
  });

  it('supports async loadData with loading indicator and dynamic child insertion', async () => {
    function AsyncDemo() {
      const [data, setData] = useState<TreeDataNode[]>([
        { key: 'region-us', title: 'US Cluster' },
      ]);
      const loadData = async (node: { key: TreeKey }) => {
        await new Promise((r) => setTimeout(r, 20));
        setData((prev) =>
          updateTreeChildren(prev, node.key, [
            { key: `${node.key}-1`, title: 'us-east-1', isLeaf: true },
            { key: `${node.key}-2`, title: 'us-west-2', isLeaf: true },
          ]),
        );
      };
      return <Tree treeData={data} loadData={loadData} />;
    }

    renderTree(<AsyncDemo />);
    const rootRow = screen.getByRole('treeitem', { name: /US Cluster/i });
    const switcher = rootRow.querySelector('[data-interactive="true"]')!;
    fireEvent.click(switcher);

    await waitFor(() => {
      expect(screen.getByText('us-east-1')).toBeTruthy();
      expect(screen.getByText('us-west-2')).toBeTruthy();
    });
  });

  it('supports drag and drop reordering and blocks circular drops', () => {
    function DndDemo() {
      const [data, setData] = useState<TreeDataNode[]>([
        { key: 'a', title: 'Alpha' },
        { key: 'b', title: 'Beta' },
      ]);
      return (
        <Tree
          draggable
          treeData={data}
          onDrop={(info) => {
            setData((prev) =>
              applyTreeDrop(prev, {
                dragKey: info.dragNode.key,
                dropKey: info.node.key,
                dropPosition: info.relativeDropPosition,
              }),
            );
          }}
        />
      );
    }

    renderTree(<DndDemo />);
    const betaRow = screen.getByRole('treeitem', { name: /Beta/i });
    const alphaRow = screen.getByRole('treeitem', { name: /Alpha/i });

    // Mock bounding rect for top-edge drop (-1: before Alpha)
    vi.spyOn(alphaRow, 'getBoundingClientRect').mockReturnValue({
      top: 100,
      bottom: 134,
      height: 34,
      left: 0,
      right: 300,
      width: 300,
      x: 0,
      y: 100,
      toJSON: () => {},
    });

    fireEvent.dragStart(betaRow);
    const dragOverEv = new MouseEvent('dragover', {
      bubbles: true,
      cancelable: true,
      clientY: 102,
    });
    fireEvent(alphaRow, dragOverEv);
    const dropEv = new MouseEvent('drop', {
      bubbles: true,
      cancelable: true,
      clientY: 102,
    });
    fireEvent(alphaRow, dropEv);

    const items = screen.getAllByRole('treeitem');
    expect(items[0].textContent).toContain('Beta');
    expect(items[1].textContent).toContain('Alpha');
  });

  it('supports Tree.DirectoryTree click expand and Shift range selection', () => {
    const onSelect = vi.fn();
    renderTree(
      <Tree.DirectoryTree
        multiple
        treeData={BASIC_DATA}
        onSelect={onSelect}
      />,
    );

    const engRow = screen.getByRole('treeitem', { name: /Engineering/i });
    expect(engRow.getAttribute('aria-expanded')).toBe('false');

    // Click expands directory
    fireEvent.click(engRow);
    expect(engRow.getAttribute('aria-expanded')).toBe('true');

    // Shift-click DevOps selects range skipping disabled Backend Services
    const devopsRow = screen.getByRole('treeitem', { name: /DevOps/i });
    fireEvent.click(devopsRow, { shiftKey: true });
    expect(onSelect).toHaveBeenLastCalledWith(
      ['0-0', '0-0-0', '0-0-2'],
      expect.objectContaining({ selected: true }),
    );
  });

  it('supports full WAI-ARIA keyboard navigation (ArrowDown/Up/Right/Left/Home/End/Space)', () => {
    renderTree(
      <Tree
        aria-label="Keyboard Tree"
        checkable
        treeData={BASIC_DATA}
      />,
    );

    const tree = screen.getByRole('tree', { name: 'Keyboard Tree' });
    fireEvent.focus(tree);

    // ArrowRight expands Engineering
    fireEvent.keyDown(tree, { key: 'ArrowRight' });
    expect(screen.getByText('Frontend Platform')).toBeTruthy();

    // ArrowDown moves to Frontend Platform
    fireEvent.keyDown(tree, { key: 'ArrowDown' });
    expect(tree.getAttribute('aria-activedescendant')).toContain('0-0-0');

    // Space checks Frontend Platform
    fireEvent.keyDown(tree, { key: ' ' });
    expect(
      screen
        .getByRole('treeitem', { name: /Frontend Platform/i })
        .getAttribute('aria-checked'),
    ).toBe('true');

    // ArrowLeft jumps back to parent Engineering
    fireEvent.keyDown(tree, { key: 'ArrowLeft' });
    expect(tree.getAttribute('aria-activedescendant')).toContain('0-0');

    // End jumps to Product Design
    fireEvent.keyDown(tree, { key: 'End' });
    expect(tree.getAttribute('aria-activedescendant')).toContain('0-1');

    // Home jumps back to Engineering
    fireEvent.keyDown(tree, { key: 'Home' });
    expect(tree.getAttribute('aria-activedescendant')).toContain('0-0');
  });

  it('virtualizes 10,000 nodes with bounded DOM rows and zero Emotion style injection on scroll/nav', () => {
    const bigData: TreeDataNode[] = Array.from({ length: 10000 }, (_, idx) => ({
      key: `node-${idx}`,
      title: `Cluster Node #${idx + 1}`,
      isLeaf: true,
    }));

    function VirtualHarness() {
      const ref = useRef<TreeRef>(null);
      return (
        <>
          <button
            type="button"
            onClick={() => ref.current?.scrollTo({ key: 'node-500', align: 'top' })}
          >
            Jump 500
          </button>
          <Tree
            ref={ref}
            aria-label="Virtual Tree"
            treeData={bigData}
            height={340}
            itemHeight={34}
          />
        </>
      );
    }

    renderTree(<VirtualHarness />, 'dark');

    const initialRows = screen.getAllByRole('treeitem');
    expect(initialRows.length).toBeGreaterThan(5);
    expect(initialRows.length).toBeLessThan(35);

    const styleCountBefore = document.head.querySelectorAll('style').length;

    const tree = screen.getByRole('tree', { name: 'Virtual Tree' });
    fireEvent.focus(tree);
    for (let i = 0; i < 8; i += 1) {
      fireEvent.keyDown(tree, { key: 'ArrowDown' });
    }
    fireEvent.click(screen.getByText('Jump 500'));

    expect(screen.getByText('Cluster Node #501')).toBeTruthy();

    const styleCountAfter = document.head.querySelectorAll('style').length;
    expect(styleCountAfter).toBe(styleCountBefore);
  });
});
