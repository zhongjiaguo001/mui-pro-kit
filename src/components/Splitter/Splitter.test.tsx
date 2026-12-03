import React, { useState } from 'react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Dialog } from '@mui/material';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { Splitter } from './Splitter';

type ResizeCallback = ResizeObserverCallback;

class ControllableResizeObserver {
  static instances: ControllableResizeObserver[] = [];
  private cb: ResizeCallback;
  targets = new Set<Element>();

  constructor(cb: ResizeCallback) {
    this.cb = cb;
    ControllableResizeObserver.instances.push(this);
  }

  observe(target: Element) {
    this.targets.add(target);
  }

  unobserve(target: Element) {
    this.targets.delete(target);
  }

  disconnect() {
    this.targets.clear();
  }

  static triggerAll() {
    for (const inst of ControllableResizeObserver.instances) {
      const entries = Array.from(inst.targets).map(
        (target) =>
          ({
            target,
            contentRect: target.getBoundingClientRect(),
            borderBoxSize: [],
            contentBoxSize: [],
            devicePixelContentBoxSize: [],
          }) as unknown as ResizeObserverEntry,
      );
      if (entries.length > 0) {
        inst.cb(entries, inst as unknown as ResizeObserver);
      }
    }
  }
}

let mockedRect = { width: 1000, height: 600 };
let originalGetBoundingClientRect: typeof HTMLElement.prototype.getBoundingClientRect;
let originalResizeObserver: typeof window.ResizeObserver;

function mockContainerRect(width: number, height: number) {
  mockedRect = { width, height };
}

function renderWithTheme(ui: React.ReactElement, direction: 'ltr' | 'rtl' = 'ltr') {
  const theme = createTheme({ direction });
  return render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);
}

function dispatchPointer(
  target: Element | Window | Document | Node,
  type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel',
  init: Partial<PointerEventInit> = {},
) {
  const event = new window.PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    button: 0,
    pointerId: 1,
    ...init,
  });
  fireEvent(target, event);
}

beforeEach(() => {
  ControllableResizeObserver.instances = [];
  mockedRect = { width: 1000, height: 600 };
  originalResizeObserver = window.ResizeObserver;
  window.ResizeObserver =
    ControllableResizeObserver as unknown as typeof ResizeObserver;
  globalThis.ResizeObserver = window.ResizeObserver;

  originalGetBoundingClientRect = HTMLElement.prototype.getBoundingClientRect;
  HTMLElement.prototype.getBoundingClientRect = function () {
    if (this.classList?.contains('MuiSplitter-root')) {
      return {
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: mockedRect.width,
        bottom: mockedRect.height,
        width: mockedRect.width,
        height: mockedRect.height,
        toJSON: () => ({}),
      } as DOMRect;
    }
    return originalGetBoundingClientRect.call(this);
  };
});

afterEach(() => {
  window.ResizeObserver = originalResizeObserver;
  globalThis.ResizeObserver = originalResizeObserver;
  HTMLElement.prototype.getBoundingClientRect = originalGetBoundingClientRect;
});

describe('Splitter — Phase 1: Functional Testing', () => {
  it('renders empty, null, boolean, and single-panel edge cases safely without separator bars', () => {
    const { container, rerender } = renderWithTheme(
      <Splitter data-testid="empty-splitter">
        {null}
        {false}
        {undefined}
      </Splitter>,
    );
    expect(screen.getByTestId('empty-splitter')).toBeTruthy();
    expect(container.querySelectorAll('[role="separator"]').length).toBe(0);

    rerender(
      <ThemeProvider theme={createTheme()}>
        <Splitter data-testid="single-splitter">
          <Splitter.Panel data-testid="only-panel">Solo Content</Splitter.Panel>
        </Splitter>
      </ThemeProvider>,
    );
    expect(screen.getByText('Solo Content')).toBeTruthy();
    expect(container.querySelectorAll('[role="separator"]').length).toBe(0);
    expect(screen.getByTestId('only-panel').style.flexBasis).toBe('1000px');
  });

  it('preserves non-Splitter.Panel children such as custom components and native elements', () => {
    const CustomPane: React.FC<{ label: string }> = ({ label }) => (
      <section data-testid={`custom-${label}`}>Custom {label}</section>
    );

    renderWithTheme(
      <Splitter>
        <CustomPane label="A" />
        <div data-testid="native-b">Native B</div>
      </Splitter>,
    );

    expect(screen.getByTestId('custom-A').textContent).toBe('Custom A');
    expect(screen.getByTestId('native-b').textContent).toBe('Native B');
  });

  it('supports Fragment children, orientation alias precedence, semantic classNames/styles, and custom icons', () => {
    const { container } = renderWithTheme(
      <Splitter
        layout="horizontal"
        orientation="vertical"
        ariaLabel="Vertical Split"
        className="outer-cls"
        classNames={{
          root: 'slot-root',
          panel: 'slot-panel',
          dragger: 'slot-dragger',
          draggerIcon: 'slot-dragger-icon',
          collapseButton: 'slot-collapse-btn',
        }}
        styles={{
          root: { borderWidth: '2px' },
          panel: { paddingTop: '4px' },
          dragger: { opacity: 0.9 },
          draggerIcon: { letterSpacing: '1px' },
          collapseButton: { margin: '1px' },
        }}
        draggerIcon={<span data-testid="custom-dragger">:::</span>}
        collapsibleIcon={{
          start: <span data-testid="custom-start">^</span>,
          end: <span data-testid="custom-end">v</span>,
        }}
        data-testid="styled-splitter"
      >
        <>
          <Splitter.Panel defaultSize="40%" collapsible={{ start: true, showCollapsibleIcon: true }}>
            Top
          </Splitter.Panel>
          <Splitter.Panel collapsible={{ end: true, showCollapsibleIcon: true }}>
            Bottom
          </Splitter.Panel>
        </>
      </Splitter>,
    );

    const root = screen.getByTestId('styled-splitter');
    expect(root.getAttribute('data-splitter-layout')).toBe('vertical');
    expect(root.className).toContain('MuiSplitter-vertical');
    expect(root.className).toContain('outer-cls');
    expect(root.className).toContain('slot-root');
    expect(root.style.borderWidth).toBe('2px');

    const panels = container.querySelectorAll<HTMLElement>('[data-splitter-panel]');
    expect(panels[0].style.flexBasis).toBe('240px');
    expect(panels[1].style.flexBasis).toBe('360px');
    expect(panels[0].className).toContain('slot-panel');
    expect(panels[0].style.paddingTop).toBe('4px');

    expect(screen.getByTestId('custom-dragger')).toBeTruthy();
    expect(screen.getByTestId('custom-start')).toBeTruthy();
    expect(screen.getByTestId('custom-end')).toBeTruthy();
    expect(container.querySelector('.slot-dragger')).toBeTruthy();
    expect(container.querySelector('.slot-dragger-icon')).toBeTruthy();
    expect(container.querySelectorAll('.slot-collapse-btn').length).toBe(2);
  });

  it('does not misreport unmeasured (0px container) collapsible panels as already collapsed', () => {
    mockContainerRect(0, 0);
    const { container } = renderWithTheme(
      <Splitter>
        <Splitter.Panel defaultSize="30%" collapsible={{ start: true, showCollapsibleIcon: true }}>
          Left
        </Splitter.Panel>
        <Splitter.Panel collapsible={{ end: true, showCollapsibleIcon: true }}>
          Right
        </Splitter.Panel>
      </Splitter>,
    );

    const startBtn = container.querySelector('[data-splitter-collapse-dir="start"]');
    const endBtn = container.querySelector('[data-splitter-collapse-dir="end"]');
    expect(startBtn?.getAttribute('data-splitter-collapse-action')).toBe('collapse');
    expect(endBtn?.getAttribute('data-splitter-collapse-action')).toBe('collapse');
  });

  it('handles uncontrolled dragging, callbacks, min/max clamping without redundant onResize spam, and container resize proportion preservation', () => {
    const onResizeStart = vi.fn();
    const onResize = vi.fn();
    const onResizeEnd = vi.fn();

    const { container } = renderWithTheme(
      <Splitter
        onResizeStart={onResizeStart}
        onResize={onResize}
        onResizeEnd={onResizeEnd}
      >
        <Splitter.Panel defaultSize="40%" min={200} max={700} data-testid="p0">
          P0
        </Splitter.Panel>
        <Splitter.Panel min={200} data-testid="p1">
          P1
        </Splitter.Panel>
      </Splitter>,
    );

    const p0 = screen.getByTestId('p0');
    const p1 = screen.getByTestId('p1');
    expect(p0.style.flexBasis).toBe('400px');
    expect(p1.style.flexBasis).toBe('600px');

    const sep = container.querySelector('[role="separator"]')!;
    dispatchPointer(sep, 'pointerdown', { clientX: 400 });
    expect(onResizeStart).toHaveBeenCalledTimes(1);
    expect(onResizeStart).toHaveBeenLastCalledWith([400, 600]);

    // Drag right +150px -> [550, 450]
    dispatchPointer(window, 'pointermove', { clientX: 550 });
    expect(p0.style.flexBasis).toBe('550px');
    expect(p1.style.flexBasis).toBe('450px');
    expect(onResize).toHaveBeenCalledTimes(1);
    expect(onResize).toHaveBeenLastCalledWith([550, 450]);

    // Drag past max (700px) repeatedly -> should clamp at 700 and NOT spam onResize with identical values
    dispatchPointer(window, 'pointermove', { clientX: 900 });
    expect(p0.style.flexBasis).toBe('700px');
    expect(onResize).toHaveBeenCalledTimes(2);
    dispatchPointer(window, 'pointermove', { clientX: 950 });
    dispatchPointer(window, 'pointermove', { clientX: 980 });
    expect(onResize).toHaveBeenCalledTimes(2);

    dispatchPointer(window, 'pointerup', { clientX: 980 });
    expect(onResizeEnd).toHaveBeenCalledTimes(1);
    expect(onResizeEnd).toHaveBeenLastCalledWith([700, 300]);

    // Container shrinks from 1000 to 500 -> preserves 70/30 ratio clamped to min=200 => [300, 200]
    mockContainerRect(500, 600);
    act(() => {
      ControllableResizeObserver.triggerAll();
    });
    expect(p0.style.flexBasis).toBe('300px');
    expect(p1.style.flexBasis).toBe('200px');
  });

  it('supports fully controlled mode (honors parent state and rejects uncontrolled drift)', () => {
    const ControlledHarness: React.FC<{ acceptResize: boolean }> = ({ acceptResize }) => {
      const [sizes, setSizes] = useState<(number | string)[]>(['30%', '70%']);
      return (
        <>
          <button type="button" onClick={() => setSizes(['60%', '40%'])}>
            Set 60/40
          </button>
          <Splitter
            onResize={(next) => {
              if (acceptResize) setSizes(next);
            }}
          >
            <Splitter.Panel size={sizes[0]} min="15%" data-testid="cp0">
              C0
            </Splitter.Panel>
            <Splitter.Panel size={sizes[1]} min="15%" data-testid="cp1">
              C1
            </Splitter.Panel>
          </Splitter>
        </>
      );
    };

    // Case 1: Parent ignores onResize -> sizes must stay locked
    const { container, rerender } = renderWithTheme(<ControlledHarness acceptResize={false} />);
    expect(screen.getByTestId('cp0').style.flexBasis).toBe('300px');
    const sep = container.querySelector('[role="separator"]')!;
    dispatchPointer(sep, 'pointerdown', { clientX: 300 });
    dispatchPointer(window, 'pointermove', { clientX: 450 });
    dispatchPointer(window, 'pointerup', { clientX: 450 });
    expect(screen.getByTestId('cp0').style.flexBasis).toBe('300px');

    // Case 2: Parent accepts onResize and programmatic preset works
    rerender(
      <ThemeProvider theme={createTheme()}>
        <ControlledHarness acceptResize={true} />
      </ThemeProvider>,
    );
    fireEvent.click(screen.getByText('Set 60/40'));
    expect(screen.getByTestId('cp0').style.flexBasis).toBe('600px');
    expect(screen.getByTestId('cp1').style.flexBasis).toBe('400px');

    dispatchPointer(sep, 'pointerdown', { clientX: 600 });
    dispatchPointer(window, 'pointermove', { clientX: 500 });
    dispatchPointer(window, 'pointerup', { clientX: 500 });
    expect(screen.getByTestId('cp0').style.flexBasis).toBe('500px');
    expect(screen.getByTestId('cp1').style.flexBasis).toBe('500px');
  });

  it('supports partially controlled panels (dragging between uncontrolled siblings still updates them)', () => {
    const { container } = renderWithTheme(
      <Splitter>
        <Splitter.Panel size={200} data-testid="pc0">
          Fixed Controlled
        </Splitter.Panel>
        <Splitter.Panel data-testid="pc1">Uncontrolled Mid</Splitter.Panel>
        <Splitter.Panel data-testid="pc2">Uncontrolled Right</Splitter.Panel>
      </Splitter>,
    );

    expect(screen.getByTestId('pc0').style.flexBasis).toBe('200px');
    expect(screen.getByTestId('pc1').style.flexBasis).toBe('400px');
    expect(screen.getByTestId('pc2').style.flexBasis).toBe('400px');

    const separators = container.querySelectorAll('[role="separator"]');
    expect(separators.length).toBe(2);

    // Drag bar 1 (between uncontrolled pc1 and pc2) by +100px
    dispatchPointer(separators[1], 'pointerdown', { clientX: 600 });
    dispatchPointer(window, 'pointermove', { clientX: 700 });
    dispatchPointer(window, 'pointerup', { clientX: 700 });

    expect(screen.getByTestId('pc0').style.flexBasis).toBe('200px');
    expect(screen.getByTestId('pc1').style.flexBasis).toBe('500px');
    expect(screen.getByTestId('pc2').style.flexBasis).toBe('300px');
  });

  it('defers size commit in lazy mode until pointerup while displaying ghost preview bar', () => {
    const onResize = vi.fn();
    const onResizeEnd = vi.fn();
    const { container } = renderWithTheme(
      <Splitter lazy onResize={onResize} onResizeEnd={onResizeEnd}>
        <Splitter.Panel defaultSize="40%" min="20%" max="70%" data-testid="lp0">
          L0
        </Splitter.Panel>
        <Splitter.Panel data-testid="lp1">L1</Splitter.Panel>
      </Splitter>,
    );

    const sep = container.querySelector('[role="separator"]')!;
    dispatchPointer(sep, 'pointerdown', { clientX: 400 });
    expect(container.querySelector('[data-splitter-lazy-ghost="0"]')).toBeTruthy();

    dispatchPointer(window, 'pointermove', { clientX: 550 });
    // Sizes must NOT update yet in lazy mode
    expect(screen.getByTestId('lp0').style.flexBasis).toBe('400px');
    expect(onResize).not.toHaveBeenCalled();

    dispatchPointer(window, 'pointerup', { clientX: 550 });
    expect(container.querySelector('[data-splitter-lazy-ghost="0"]')).toBeNull();
    expect(screen.getByTestId('lp0').style.flexBasis).toBe('550px');
    expect(onResize).toHaveBeenCalledTimes(1);
    expect(onResize).toHaveBeenCalledWith([550, 450]);
    expect(onResizeEnd).toHaveBeenCalledWith([550, 450]);
  });

  it('handles collapse/expand triggers, caches and restores exact sizes, and respects resizable=false', () => {
    const onCollapse = vi.fn();
    const { container } = renderWithTheme(
      <Splitter onCollapse={onCollapse}>
        <Splitter.Panel
          defaultSize={260}
          min={120}
          collapsible={{ start: true, showCollapsibleIcon: true }}
          data-testid="col0"
        >
          Left
        </Splitter.Panel>
        <Splitter.Panel
          min={200}
          collapsible={{ end: true, showCollapsibleIcon: true }}
          data-testid="col1"
        >
          Mid
        </Splitter.Panel>
        <Splitter.Panel defaultSize={200} resizable={false} data-testid="col2">
          Locked Right
        </Splitter.Panel>
      </Splitter>,
    );

    // Bar 1 touches resizable=false panel -> disabled
    const seps = container.querySelectorAll('[role="separator"]');
    expect(seps[0].getAttribute('aria-disabled')).toBe('false');
    expect(seps[0].getAttribute('tabindex')).toBe('0');
    expect(seps[1].getAttribute('aria-disabled')).toBe('true');
    expect(seps[1].getAttribute('tabindex')).toBe('-1');

    // Click start collapse button on bar 0 -> collapses panel 0 (260px -> 0px)
    const collapseLeft = container.querySelector(
      '[data-splitter-bar="0"] [data-splitter-collapse-dir="start"]',
    )!;
    fireEvent.click(collapseLeft);
    expect(screen.getByTestId('col0').getAttribute('data-collapsed')).toBe('true');
    expect(screen.getByTestId('col0').style.flexBasis).toBe('0px');
    expect(screen.getByTestId('col1').style.flexBasis).toBe('800px');
    expect(onCollapse).toHaveBeenLastCalledWith([true, false, false], [0, 800, 200]);

    // Expand panel 0 -> restores exact cached 260px
    const expandLeft = container.querySelector(
      '[data-splitter-bar="0"] [data-splitter-collapse-dir="end"]',
    )!;
    expect(expandLeft.getAttribute('data-splitter-collapse-action')).toBe('expand');
    fireEvent.click(expandLeft);
    expect(screen.getByTestId('col0').getAttribute('data-collapsed')).toBe('false');
    expect(screen.getByTestId('col0').style.flexBasis).toBe('260px');
    expect(onCollapse).toHaveBeenLastCalledWith([false, false, false], [260, 540, 200]);
  });

  it('resets cached percentages cleanly when all panels are removed and later re-mounted with same keys', () => {
    const DynamicHarness: React.FC<{ count: number }> = ({ count }) => (
      <Splitter>
        {Array.from({ length: count }, (_, idx) => (
          <Splitter.Panel
            key={`k-${idx}`}
            defaultSize={idx === 0 ? 300 : undefined}
            data-testid={`dp-${idx}`}
          >
            Panel {idx}
          </Splitter.Panel>
        ))}
      </Splitter>
    );

    const { container, rerender } = renderWithTheme(<DynamicHarness count={2} />);
    const sep = container.querySelector('[role="separator"]')!;
    dispatchPointer(sep, 'pointerdown', { clientX: 300 });
    dispatchPointer(window, 'pointermove', { clientX: 600 });
    dispatchPointer(window, 'pointerup', { clientX: 600 });
    expect(screen.getByTestId('dp-0').style.flexBasis).toBe('600px');

    // Drop to 0 panels, then restore 2 panels with same keys -> should reset to defaultSize 300px, not stale 600px
    rerender(
      <ThemeProvider theme={createTheme()}>
        <DynamicHarness count={0} />
      </ThemeProvider>,
    );
    rerender(
      <ThemeProvider theme={createTheme()}>
        <DynamicHarness count={2} />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('dp-0').style.flexBasis).toBe('300px');
  });
});

describe('Splitter — Phase 2: Interaction, MUI & A11y Testing', () => {
  it('supports keyboard navigation (Arrows, Shift+Arrows, Home, End, Enter/Space) and accurate ARIA bounds', () => {
    const onResize = vi.fn();
    const onCollapse = vi.fn();
    const { container } = renderWithTheme(
      <Splitter onResize={onResize} onCollapse={onCollapse}>
        <Splitter.Panel defaultSize="40%" min="20%" max="70%" collapsible={{ start: true }} data-testid="kb0">
          K0
        </Splitter.Panel>
        <Splitter.Panel min="20%" data-testid="kb1">
          K1
        </Splitter.Panel>
      </Splitter>,
    );

    const sep = container.querySelector<HTMLElement>('[role="separator"]')!;
    expect(sep.getAttribute('aria-valuenow')).toBe('40');
    expect(sep.getAttribute('aria-valuemin')).toBe('0'); // collapsible panel can reach 0
    expect(sep.getAttribute('aria-valuemax')).toBe('70');

    // ArrowRight +16px
    fireEvent.keyDown(sep, { key: 'ArrowRight' });
    expect(screen.getByTestId('kb0').style.flexBasis).toBe('416px');

    // Shift + ArrowLeft -64px -> 352px
    fireEvent.keyDown(sep, { key: 'ArrowLeft', shiftKey: true });
    expect(screen.getByTestId('kb0').style.flexBasis).toBe('352px');

    // Home -> min (200px)
    fireEvent.keyDown(sep, { key: 'Home' });
    expect(screen.getByTestId('kb0').style.flexBasis).toBe('200px');

    // Pressing Home again at min wall should not fire extra onResize
    const callsAtMin = onResize.mock.calls.length;
    fireEvent.keyDown(sep, { key: 'Home' });
    expect(onResize.mock.calls.length).toBe(callsAtMin);

    // End -> max (700px)
    fireEvent.keyDown(sep, { key: 'End' });
    expect(screen.getByTestId('kb0').style.flexBasis).toBe('700px');

    // Enter -> collapse panel 0, Enter again -> expand back to 700px
    fireEvent.keyDown(sep, { key: 'Enter' });
    expect(screen.getByTestId('kb0').style.flexBasis).toBe('0px');
    expect(onCollapse).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(sep, { key: ' ' });
    expect(screen.getByTestId('kb0').style.flexBasis).toBe('700px');
    expect(onCollapse).toHaveBeenCalledTimes(2);
  });

  it('handles RTL dragging and Home/End keyboard directions consistently', () => {
    const { container } = renderWithTheme(
      <Splitter dir="rtl">
        <Splitter.Panel defaultSize="40%" min="20%" max="70%" data-testid="rtl0">
          RTL 0
        </Splitter.Panel>
        <Splitter.Panel min="20%" data-testid="rtl1">
          RTL 1
        </Splitter.Panel>
      </Splitter>,
      'rtl',
    );

    const sep = container.querySelector<HTMLElement>('[role="separator"]')!;
    expect(sep.getAttribute('aria-valuemin')).toBe('20');
    expect(sep.getAttribute('aria-valuemax')).toBe('70');

    // In RTL, dragging visually left (-100px) expands first (right-hand) panel from 400 -> 500
    dispatchPointer(sep, 'pointerdown', { clientX: 600 });
    dispatchPointer(window, 'pointermove', { clientX: 500 });
    dispatchPointer(window, 'pointerup', { clientX: 500 });
    expect(screen.getByTestId('rtl0').style.flexBasis).toBe('500px');

    // Home always shrinks primary panel to min (200px), End expands to max (700px)
    fireEvent.keyDown(sep, { key: 'Home' });
    expect(screen.getByTestId('rtl0').style.flexBasis).toBe('200px');
    fireEvent.keyDown(sep, { key: 'End' });
    expect(screen.getByTestId('rtl0').style.flexBasis).toBe('700px');
  });

  it('cancels drag on Escape without closing an enclosing MUI Dialog, and reverts on pointercancel', () => {
    const onDialogClose = vi.fn();
    const onResizeEnd = vi.fn();

    renderWithTheme(
      <Dialog open onClose={onDialogClose}>
        <Splitter onResizeEnd={onResizeEnd}>
          <Splitter.Panel defaultSize="40%" data-testid="dlg0">
            D0
          </Splitter.Panel>
          <Splitter.Panel data-testid="dlg1">D1</Splitter.Panel>
        </Splitter>
      </Dialog>,
    );

    const sep = document.querySelector('[role="separator"]')!;
    // Start drag, move to 600, press Escape -> reverts to 400 and does NOT close Dialog!
    dispatchPointer(sep, 'pointerdown', { clientX: 400 });
    dispatchPointer(window, 'pointermove', { clientX: 600 });
    expect(screen.getByTestId('dlg0').style.flexBasis).toBe('600px');

    // Dispatch Escape from separator inside Dialog (bubbles to Modal unless captured by SplitBar)
    fireEvent.keyDown(sep, { key: 'Escape', bubbles: true });
    expect(screen.getByTestId('dlg0').style.flexBasis).toBe('400px');
    expect(onResizeEnd).toHaveBeenLastCalledWith([400, 600]);
    expect(onDialogClose).not.toHaveBeenCalled();

    // Drag and trigger pointercancel -> cancels cleanly and reverts to 400
    dispatchPointer(sep, 'pointerdown', { clientX: 400, pointerId: 1 });
    dispatchPointer(window, 'pointermove', { clientX: 550, pointerId: 1 });
    // Secondary pointer must be ignored
    dispatchPointer(window, 'pointerup', { clientX: 550, pointerId: 2 });
    expect(screen.getByTestId('dlg0').style.flexBasis).toBe('550px');

    dispatchPointer(window, 'pointercancel', { clientX: 550, pointerId: 1 });
    expect(screen.getByTestId('dlg0').style.flexBasis).toBe('400px');
  });

  it('restores document.body styles and clears isAnyDragging if a SplitBar unmounts mid-drag', () => {
    document.body.style.userSelect = 'text';
    document.body.style.cursor = 'crosshair';

    const MidDragUnmountHarness: React.FC<{ showThird: boolean }> = ({ showThird }) => (
      <Splitter>
        <Splitter.Panel key="a" data-testid="u0">A</Splitter.Panel>
        <Splitter.Panel key="b" data-testid="u1">B</Splitter.Panel>
        {showThird && <Splitter.Panel key="c" data-testid="u2">C</Splitter.Panel>}
      </Splitter>
    );

    const { container, rerender } = renderWithTheme(<MidDragUnmountHarness showThird={true} />);
    const seps = container.querySelectorAll('[role="separator"]');
    expect(seps.length).toBe(2);

    // Begin dragging bar 1 (between B and C)
    dispatchPointer(seps[1], 'pointerdown', { clientX: 666 });
    expect(document.body.style.userSelect).toBe('none');
    expect(getComputedStyle(screen.getByTestId('u0')).pointerEvents).toBe('none');

    // Unmount panel C (and bar 1) while drag is still active!
    rerender(
      <ThemeProvider theme={createTheme()}>
        <MidDragUnmountHarness showThird={false} />
      </ThemeProvider>,
    );

    // Body styles must restore to previous values and panels must NOT stay stuck with pointerEvents: none
    expect(document.body.style.userSelect).toBe('text');
    expect(document.body.style.cursor).toBe('crosshair');
    expect(getComputedStyle(screen.getByTestId('u0')).pointerEvents).not.toBe('none');
  });

  it('ignores non-primary mouse buttons, isolates nested splitters, and stays consistent under rapid collapse toggles', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const outerResize = vi.fn();
    const innerResize = vi.fn();

    const { container } = renderWithTheme(
      <Splitter onResize={outerResize} data-testid="outer-split">
        <Splitter.Panel defaultSize="30%" collapsible={{ start: true, showCollapsibleIcon: true }} data-testid="outer-0">
          Sidebar
        </Splitter.Panel>
        <Splitter.Panel data-testid="outer-1">
          <Splitter layout="vertical" onResize={innerResize} data-testid="inner-split">
            <Splitter.Panel defaultSize="50%" data-testid="inner-0">Editor</Splitter.Panel>
            <Splitter.Panel data-testid="inner-1">Terminal</Splitter.Panel>
          </Splitter>
        </Splitter.Panel>
      </Splitter>,
    );

    // Right-click on outer bar should NOT trigger drag
    const outerSep = container.querySelector('[data-testid="outer-split"] > [data-splitter-bar="0"] [role="separator"]')!;
    dispatchPointer(outerSep, 'pointerdown', { button: 2, clientX: 300 });
    dispatchPointer(window, 'pointermove', { clientX: 500 });
    dispatchPointer(window, 'pointerup', { clientX: 500 });
    expect(outerResize).not.toHaveBeenCalled();

    // Dragging inner vertical separator must NOT fire outerResize
    const innerSep = container.querySelector('[data-testid="inner-split"] [role="separator"]')!;
    dispatchPointer(innerSep, 'pointerdown', { clientY: 300 });
    dispatchPointer(window, 'pointermove', { clientY: 400 });
    dispatchPointer(window, 'pointerup', { clientY: 400 });
    expect(innerResize).toHaveBeenCalled();
    expect(outerResize).not.toHaveBeenCalled();

    // Rapid collapse/expand 10 times -> exact size preserved without drift
    for (let i = 0; i < 5; i += 1) {
      const collapseBtn = container.querySelector(
        '[data-testid="outer-split"] > [data-splitter-bar="0"] [data-splitter-collapse-dir="start"]',
      )!;
      fireEvent.click(collapseBtn);
      expect(screen.getByTestId('outer-0').style.flexBasis).toBe('0px');

      const expandBtn = container.querySelector(
        '[data-testid="outer-split"] > [data-splitter-bar="0"] [data-splitter-collapse-dir="end"]',
      )!;
      fireEvent.click(expandBtn);
      expect(screen.getByTestId('outer-0').style.flexBasis).toBe('300px');
    }

    expect(consoleError).not.toHaveBeenCalled();
    expect(consoleWarn).not.toHaveBeenCalled();
    consoleError.mockRestore();
    consoleWarn.mockRestore();
  });

  it('reveals auto collapse buttons on hover/focus and hides them on mouseLeave/blur', () => {
    const { container } = renderWithTheme(
      <Splitter>
        <Splitter.Panel defaultSize="40%" collapsible={{ start: true, showCollapsibleIcon: 'auto' }}>
          A
        </Splitter.Panel>
        <Splitter.Panel>B</Splitter.Panel>
      </Splitter>,
    );

    const bar = container.querySelector<HTMLElement>('[data-splitter-bar="0"]')!;
    const sep = container.querySelector<HTMLElement>('[role="separator"]')!;
    const btn = container.querySelector<HTMLElement>('[data-splitter-collapse-dir="start"]')!;

    // Initially hidden in auto mode
    expect(getComputedStyle(btn).opacity).toBe('0');
    expect(getComputedStyle(btn).pointerEvents).toBe('none');

    // Hover reveals button
    fireEvent.mouseEnter(bar);
    expect(getComputedStyle(btn).opacity).toBe('1');
    expect(getComputedStyle(btn).pointerEvents).toBe('auto');

    fireEvent.mouseLeave(bar);
    expect(getComputedStyle(btn).opacity).toBe('0');

    // Keyboard focus reveals button, blur hides it
    fireEvent.focus(sep);
    expect(getComputedStyle(btn).opacity).toBe('1');

    fireEvent.blur(sep, { relatedTarget: document.body });
    expect(getComputedStyle(btn).opacity).toBe('0');
  });
});

describe('Splitter — Phase 3: Performance & Smoothness', () => {
  it('causes zero React re-renders and zero Emotion style-rule injections across 50 lazy-mode pointermove frames', () => {
    let panelRenderCount = 0;
    const HeavyPanelContent = React.memo(function HeavyPanelContent() {
      panelRenderCount += 1;
      return <div>Heavy Chart</div>;
    });

    const { container } = renderWithTheme(
      <Splitter lazy>
        <Splitter.Panel defaultSize="40%" min="20%" max="70%">
          <HeavyPanelContent />
        </Splitter.Panel>
        <Splitter.Panel>Right</Splitter.Panel>
      </Splitter>,
    );

    const sep = container.querySelector('[role="separator"]')!;
    dispatchPointer(sep, 'pointerdown', { clientX: 400 });

    const ghost = container.querySelector<HTMLElement>('[data-splitter-lazy-ghost="0"]')!;
    expect(ghost).toBeTruthy();

    const rendersAfterDragStart = panelRenderCount;
    const styleCountAfterDragStart = document.head.querySelectorAll('style').length;

    // Simulate 50 high-frequency pointermove events in lazy mode
    for (let step = 1; step <= 50; step += 1) {
      dispatchPointer(window, 'pointermove', { clientX: 400 + step * 4 });
    }

    // Zero React re-renders of HeavyPanelContent and zero new <style> tags injected
    expect(panelRenderCount).toBe(rendersAfterDragStart);
    expect(document.head.querySelectorAll('style').length).toBe(styleCountAfterDragStart);
    // Ghost transform smoothly reflects +200px clamped delta directly on DOM style
    expect(ghost.style.transform).toMatch(/translate3d\(199px,\s*0(px)?,\s*0(px)?\)/);

    dispatchPointer(window, 'pointerup', { clientX: 600 });
  });

  it('keeps memoized panel children stable during non-lazy dragging across 20 frames', () => {
    let unaffectedRenders = 0;
    const MemoContent = React.memo(function MemoContent({ label }: { label: string }) {
      unaffectedRenders += 1;
      return <div>{label}</div>;
    });

    const { container } = renderWithTheme(
      <Splitter>
        <Splitter.Panel defaultSize="30%">
          <MemoContent label="A" />
        </Splitter.Panel>
        <Splitter.Panel defaultSize="40%">
          <MemoContent label="B" />
        </Splitter.Panel>
        <Splitter.Panel>
          <MemoContent label="C" />
        </Splitter.Panel>
      </Splitter>,
    );

    const initialRenders = unaffectedRenders;
    const seps = container.querySelectorAll('[role="separator"]');
    dispatchPointer(seps[0], 'pointerdown', { clientX: 300 });
    for (let step = 1; step <= 20; step += 1) {
      dispatchPointer(window, 'pointermove', { clientX: 300 + step * 5 });
    }
    dispatchPointer(window, 'pointerup', { clientX: 400 });

    // Memoized panel children must NOT re-render while Splitter updates flexBasis!
    expect(unaffectedRenders).toBe(initialRenders);
  });

  it('forwards root ref and id cleanly', () => {
    const ref = React.createRef<HTMLDivElement>();
    renderWithTheme(
      <Splitter ref={ref} id="main-splitter" data-testid="ref-splitter">
        <Splitter.Panel defaultSize="50%">Left</Splitter.Panel>
        <Splitter.Panel>Right</Splitter.Panel>
      </Splitter>,
    );
    const el = screen.getByTestId('ref-splitter');
    expect(ref.current).toBe(el);
    expect(el.id).toBe('main-splitter');
  });

  it('supports combined 3-panel collapsible + min/max + non-resizable barrier + layout switch with zero <style> injection across non-lazy drag frames', () => {
    const onResize = vi.fn();
    const { container, rerender } = renderWithTheme(
      <Splitter onResize={onResize} data-testid="combo-splitter">
        <Splitter.Panel
          defaultSize="25%"
          min="15%"
          max="45%"
          collapsible={{ start: true, showCollapsibleIcon: true }}
          data-testid="cp-0"
        >
          Nav
        </Splitter.Panel>
        <Splitter.Panel defaultSize="50%" data-testid="cp-1">
          Main
        </Splitter.Panel>
        <Splitter.Panel resizable={false} defaultSize="25%" data-testid="cp-2">
          Fixed Inspector
        </Splitter.Panel>
      </Splitter>,
    );

    // Second bar borders a resizable=false panel -> aria-disabled="true"
    const seps = container.querySelectorAll<HTMLElement>('[role="separator"]');
    expect(seps).toHaveLength(2);
    expect(seps[0].getAttribute('aria-disabled')).toBe('false');
    expect(seps[1].getAttribute('aria-disabled')).toBe('true');

    // Warm up drag styling once, then drag continuously across 20 frames -> 0 new <style> tags
    dispatchPointer(seps[0], 'pointerdown', { clientX: 250 });
    dispatchPointer(window, 'pointermove', { clientX: 260 });
    const styleCountAfterStart = document.head.querySelectorAll('style').length;

    for (let step = 2; step <= 21; step += 1) {
      dispatchPointer(window, 'pointermove', { clientX: 250 + step * 8 });
    }
    dispatchPointer(window, 'pointerup', { clientX: 418 });

    // Clamped to max 45% (450px on 1000px container)
    expect(screen.getByTestId('cp-0').style.flexBasis).toBe('418px');
    expect(document.head.querySelectorAll('style').length).toBe(
      styleCountAfterStart,
    );

    // Collapse then restore exact pre-collapse size (418px)
    fireEvent.click(
      container.querySelector('[data-splitter-bar="0"] [data-splitter-collapse-dir="start"]')!,
    );
    expect(screen.getByTestId('cp-0').style.flexBasis).toBe('0px');
    fireEvent.click(
      container.querySelector('[data-splitter-bar="0"] [data-splitter-collapse-dir="end"]')!,
    );
    expect(screen.getByTestId('cp-0').style.flexBasis).toBe('418px');

    // Switch layout dynamically from horizontal to vertical
    rerender(
      <ThemeProvider theme={createTheme()}>
        <Splitter layout="vertical" onResize={onResize} data-testid="combo-splitter">
          <Splitter.Panel defaultSize="25%" min="15%" max="45%" data-testid="cp-0">
            Nav
          </Splitter.Panel>
          <Splitter.Panel defaultSize="50%" data-testid="cp-1">
            Main
          </Splitter.Panel>
          <Splitter.Panel resizable={false} defaultSize="25%" data-testid="cp-2">
            Fixed Inspector
          </Splitter.Panel>
        </Splitter>
      </ThemeProvider>,
    );
    expect(
      screen.getByTestId('combo-splitter').getAttribute('data-splitter-layout'),
    ).toBe('vertical');
  });
});
