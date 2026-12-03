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

  it('handles concurrent loadData calls without losing loadedKeys, deduplicates rapid triggers, and guards unmount', async () => {
    const resolvers: Record<string, () => void> = {};
    const loadSpy = vi.fn(
      (node: { key: TreeKey }) =>
        new Promise<void>((resolve) => {
          resolvers[String(node.key)] = resolve;
        }),
    );
    const onLoad = vi.fn();

    const { unmount } = renderTree(
      <Tree
        treeData={[
          { key: 'a', title: 'Node A' },
          { key: 'b', title: 'Node B' },
          { key: 'c', title: 'Node C' },
        ]}
        loadData={loadSpy}
        onLoad={onLoad}
      />,
    );

    const rowA = screen.getByRole('treeitem', { name: /Node A/i });
    const rowB = screen.getByRole('treeitem', { name: /Node B/i });
    const rowC = screen.getByRole('treeitem', { name: /Node C/i });

    const switcherA = rowA.querySelector('[data-interactive="true"]')!;
    const switcherB = rowB.querySelector('[data-interactive="true"]')!;
    const switcherC = rowC.querySelector('[data-interactive="true"]')!;

    // Trigger A twice rapidly -> loadData must only be called once for A
    fireEvent.click(switcherA);
    fireEvent.click(switcherA); // collapses A
    fireEvent.click(switcherA); // re-expands A while still loading
    expect(loadSpy).toHaveBeenCalledTimes(1);

    // Trigger B concurrently while A is still pending
    fireEvent.click(switcherB);
    expect(loadSpy).toHaveBeenCalledTimes(2);

    // Resolve A then B -> onLoad after B must retain BOTH 'a' and 'b'
    resolvers['a']();
    await waitFor(() => {
      expect(onLoad).toHaveBeenCalledTimes(1);
    });
    resolvers['b']();
    await waitFor(() => {
      expect(onLoad).toHaveBeenCalledTimes(2);
    });
    const lastLoadedKeys = onLoad.mock.calls[1][0] as TreeKey[];
    expect(lastLoadedKeys).toContain('a');
    expect(lastLoadedKeys).toContain('b');

    // Start loading C, unmount before it resolves -> must NOT fire onLoad after unmount
    fireEvent.click(switcherC);
    unmount();
    resolvers['c']();
    await new Promise((r) => setTimeout(r, 20));
    expect(onLoad).toHaveBeenCalledTimes(2);
  });

  it('handles dirty null props and normalizes uncontrolled single-select state cleanly', () => {
    const nullRender = renderTree(
      <Tree
        treeData={null as unknown as TreeDataNode[]}
        expandedKeys={null as unknown as TreeKey[]}
        selectedKeys={null as unknown as TreeKey[]}
        emptyText="Safe Empty"
      />,
    );
    expect(screen.getByText('Safe Empty')).toBeTruthy();
    nullRender.unmount();

    const { rerender } = renderTree(
      <Tree
        treeData={BASIC_DATA}
        defaultExpandAll
        multiple
        defaultSelectedKeys={['0-0', '0-1']}
      />,
    );
    expect(
      screen
        .getAllByRole('treeitem')
        .filter((el) => el.getAttribute('aria-selected') === 'true'),
    ).toHaveLength(2);

    // Switching uncontrolled multiple -> single must normalize to 1 selected node
    rerender(
      <ThemeProvider theme={createTheme()}>
        <Tree treeData={BASIC_DATA} defaultExpandAll multiple={false} />
      </ThemeProvider>,
    );
    const selectedItems = screen
      .getAllByRole('treeitem')
      .filter((el) => el.getAttribute('aria-selected') === 'true');
    expect(selectedItems).toHaveLength(1);
    expect(selectedItems[0].getAttribute('data-tree-key')).toBe('0-0');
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

  it('Phase 2: blocks switcher/checkbox double-click bubbling, clears DnD highlight on leave, suppresses mouse focus-visible flash, and handles non-virtual scrollTo safely', () => {
    const onDoubleClick = vi.fn();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    let handle: TreeRef | null = null;
    function Phase2Harness() {
      const ref = useRef<TreeRef>(null);
      handle = ref.current;
      return (
        <>
          <button type="button" data-testid="outside-target">
            Outside
          </button>
          <Tree.DirectoryTree
            ref={(inst) => {
              ref.current = inst;
              handle = inst;
            }}
            aria-label="Phase2 Tree"
            checkable
            draggable
            expandAction="doubleClick"
            defaultExpandedKeys={['0-0']}
            treeData={BASIC_DATA}
            onDoubleClick={onDoubleClick}
          />
        </>
      );
    }

    renderTree(<Phase2Harness />);
    const tree = screen.getByRole('tree', { name: 'Phase2 Tree' });
    const engRow = screen.getByRole('treeitem', { name: /Engineering/i });
    const switcher = engRow.querySelector('[data-interactive="true"]')!;
    const checkbox = engRow.querySelector('input[type="checkbox"]')!;

    // Double-clicking switcher or checkbox must NOT bubble onDoubleClick to row
    fireEvent.doubleClick(switcher);
    fireEvent.doubleClick(checkbox);
    expect(onDoubleClick).not.toHaveBeenCalled();

    // Pointer-down + focus on tree should NOT flash data-focus-visible="true"
    fireEvent.mouseDown(tree);
    fireEvent.focus(tree);
    expect(engRow.getAttribute('data-focus-visible')).toBe('false');

    // Drag over Product Design, then dragLeave to outside element -> drop indicator must clear
    const productRow = screen.getByRole('treeitem', { name: /Product Design/i });
    vi.spyOn(productRow, 'getBoundingClientRect').mockReturnValue({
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
    fireEvent.dragStart(engRow);
    fireEvent(
      productRow,
      new MouseEvent('dragover', { bubbles: true, cancelable: true, clientY: 117 }),
    );
    expect(productRow.getAttribute('data-drop-position')).toBe('0');

    const outside = screen.getByTestId('outside-target');
    fireEvent.dragLeave(tree, { relatedTarget: outside });
    expect(productRow.getAttribute('data-drop-position')).toBeNull();
    fireEvent.dragEnd(engRow);

    // Non-virtual scrollTo must work even when globalThis.CSS is undefined
    const origCSS = globalThis.CSS;
    Object.defineProperty(globalThis, 'CSS', {
      value: undefined,
      configurable: true,
    });
    try {
      expect(() => handle?.scrollTo({ key: '0-1' })).not.toThrow();
    } finally {
      Object.defineProperty(globalThis, 'CSS', {
        value: origCSS,
        configurable: true,
      });
    }

    expect(consoleError).not.toHaveBeenCalled();
    expect(consoleWarn).not.toHaveBeenCalled();
    consoleError.mockRestore();
    consoleWarn.mockRestore();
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

  it('Phase 3: isolates TreeNodeRow React.memo so selecting or checking one row does not re-render unrelated rows', () => {
    const nodes: TreeDataNode[] = Array.from({ length: 20 }, (_, idx) => ({
      key: `row-${idx}`,
      title: `Row ${idx}`,
      isLeaf: true,
    }));
    const renderCounts = new Map<TreeKey, number>();
    const titleRender = (node: TreeDataNode) => {
      renderCounts.set(node.key, (renderCounts.get(node.key) ?? 0) + 1);
      return node.title as React.ReactNode;
    };

    renderTree(<Tree checkable treeData={nodes} titleRender={titleRender} />);
    expect(renderCounts.get('row-15')).toBe(1);

    // Click Row 0 and Row 1 -> untouched Row 15 must NOT re-render
    fireEvent.click(screen.getByText('Row 0'));
    fireEvent.click(screen.getByText('Row 1'));

    // Check Row 2 -> untouched Row 15 must STILL NOT re-render
    const row2 = screen.getByRole('treeitem', { name: /Row 2/i });
    fireEvent.click(row2.querySelector('input[type="checkbox"]')!);

    expect(renderCounts.get('row-15')).toBe(1);
  });

  it('Phase 4: preserves TreeNodeRow memoization across parent re-renders with inline fieldNames and loadData', () => {
    const nodes: TreeDataNode[] = [
      { key: 'a', title: 'Alpha', isLeaf: true },
      { key: 'b', title: 'Beta', isLeaf: true },
    ];
    let betaRenders = 0;
    const stableTitleRender = (node: TreeDataNode) => {
      if (node.key === 'b') betaRenders += 1;
      return node.title as React.ReactNode;
    };

    function ParentHarness() {
      const [tick, setTick] = useState(0);
      return (
        <>
          <button type="button" onClick={() => setTick((t) => t + 1)}>
            Rerender {tick}
          </button>
          <Tree
            treeData={nodes}
            fieldNames={{ key: 'key', title: 'title', children: 'children' }}
            loadData={async () => {}}
            titleRender={stableTitleRender}
          />
        </>
      );
    }

    renderTree(<ParentHarness />);
    expect(betaRenders).toBe(1);

    fireEvent.click(screen.getByText('Rerender 0'));
    fireEvent.click(screen.getByText('Rerender 1'));
    expect(betaRenders).toBe(1);
  });

  it('Phase 5: supports combined checkable + async loadData + filterTreeNode highlight + showLine + zero <style> injection on virtual interactions', async () => {
    function CombinedTreeHarness() {
      const [data, setData] = useState<TreeDataNode[]>([
        { key: 'root-a', title: 'Platform' },
        { key: 'root-b', title: 'Finance', isLeaf: true },
      ]);
      const [search, setSearch] = useState('');

      const handleLoadData = async (node: TreeDataNode) => {
        if (node.key === 'root-a') {
          setData((prev) =>
            updateTreeChildren(prev, 'root-a', [
              { key: 'child-1', title: 'Auth Service', isLeaf: true },
              { key: 'child-2', title: 'Billing Gateway', isLeaf: true },
            ]),
          );
        }
      };

      return (
        <>
          <input
            aria-label="搜索树节点"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Tree
            checkable
            showLine
            treeData={data}
            loadData={handleLoadData}
            filterTreeNode={(node) =>
              Boolean(
                search &&
                  String(node.title).toLowerCase().includes(search.toLowerCase()),
              )
            }
          />
        </>
      );
    }

    renderTree(<CombinedTreeHarness />);

    // 1. Expand Platform -> triggers async loadData & inserts 2 children
    const platformRow = screen.getByRole('treeitem', { name: /Platform/i });
    const switcher = platformRow.querySelector<HTMLElement>(
      '[data-interactive="true"]',
    )!;
    fireEvent.click(switcher);

    await waitFor(() => {
      expect(screen.getByText('Auth Service')).toBeTruthy();
      expect(screen.getByText('Billing Gateway')).toBeTruthy();
    });

    // 2. Check one newly loaded child -> parent Platform becomes indeterminate (aria-checked="mixed")
    const authRow = screen.getByRole('treeitem', { name: /Auth Service/i });
    fireEvent.click(authRow.querySelector('input[type="checkbox"]')!);
    expect(
      screen.getByRole('treeitem', { name: /Platform/i }).getAttribute('aria-checked'),
    ).toBe('mixed');

    // 3. Filter highlight marks matching node via data-matched="true"
    fireEvent.change(screen.getByLabelText('搜索树节点'), {
      target: { value: 'billing' },
    });
    const billingRow = screen.getByRole('treeitem', { name: /Billing Gateway/i });
    expect(billingRow.querySelector('[data-matched="true"]')).not.toBeNull();

    // 4. Virtualized 5,000-node tree: checking & scrolling injects zero new <style> tags
    const largeTree: TreeDataNode[] = Array.from({ length: 5000 }, (_, i) => ({
      key: `n-${i}`,
      title: `Node ${i}`,
      isLeaf: true,
    }));
    renderTree(
      <Tree
        data-testid="perf-tree"
        checkable
        height={300}
        itemHeight={34}
        treeData={largeTree}
      />,
    );
    const treeEl = screen.getByTestId('perf-tree');
    // Warm up checked state style once
    const firstCheckbox = treeEl.querySelector<HTMLInputElement>(
      'input[type="checkbox"]',
    )!;
    fireEvent.click(firstCheckbox);

    const stylesAfterWarmup = document.head.querySelectorAll('style').length;
    for (let step = 1; step <= 10; step += 1) {
      treeEl.scrollTop = step * 1700;
      fireEvent.scroll(treeEl);
    }
    expect(treeEl.querySelectorAll('[role="treeitem"]').length).toBeLessThan(35);
    expect(document.head.querySelectorAll('style').length).toBe(
      stylesAfterWarmup,
    );
  });
});
