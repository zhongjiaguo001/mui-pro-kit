import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { NavMenu } from './NavMenu';
import type { NavMenuItem } from './types';

const SAMPLE_ITEMS: NavMenuItem[] = [
  { key: 'home', label: '首页', className: 'custom-home', style: { letterSpacing: '1px' } },
  {
    key: 'workspace',
    label: '工作台',
    className: 'custom-sub',
    children: [
      { key: 'orders', label: '订单管理', extra: '⌘O' },
      { key: 'audit', label: '审计日志', disabled: true },
      { key: 'danger', label: '危险操作', danger: true },
    ],
  },
  {
    key: 'settings',
    label: '系统设置',
    children: [{ key: 'profile', label: '个人资料' }],
  },
];

function renderMenu(ui: React.ReactElement) {
  return render(<ThemeProvider theme={createTheme()}>{ui}</ThemeProvider>);
}

describe('NavMenu — Phases 1-4: Functional, Interaction, A11y & Performance Testing', () => {
  it('Phase 1: supports inline mode, accordion, multiple selection, disabled guard, and forwards item className/style', () => {
    const onSelect = vi.fn();
    const onDeselect = vi.fn();
    const onOpenChange = vi.fn();

    renderMenu(
      <NavMenu
        mode="inline"
        items={SAMPLE_ITEMS}
        accordion
        multiple
        defaultOpenKeys={['workspace']}
        onSelect={onSelect}
        onDeselect={onDeselect}
        onOpenChange={onOpenChange}
      />,
    );

    const homeItem = document.querySelector<HTMLElement>('[data-menu-key="home"]')!;
    expect(homeItem.className).toContain('custom-home');
    expect(homeItem.style.letterSpacing).toBe('1px');

    const subTrigger = document.querySelector<HTMLElement>('[data-menu-key="workspace"]')!;
    expect(subTrigger.className).toContain('custom-sub');

    // Select and deselect in multiple mode
    fireEvent.click(screen.getByText('订单管理'));
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'orders', selectedKeys: ['orders'], keyPath: ['orders', 'workspace'] }),
    );
    fireEvent.click(screen.getByText('订单管理'));
    expect(onDeselect).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'orders', selectedKeys: [] }),
    );

    // Disabled item must not trigger selection
    fireEvent.click(screen.getByText('审计日志'));
    expect(onSelect).toHaveBeenCalledTimes(1);

    // Accordion: opening 'settings' closes 'workspace'
    fireEvent.click(screen.getByText('系统设置'));
    expect(onOpenChange).toHaveBeenLastCalledWith(['settings']);
  });

  it('Phase 1 & 2: supports Enter/Space keyboard activation and Arrow key navigation in horizontal mode (including inside position:fixed)', () => {
    const onClick = vi.fn();
    renderMenu(
      <div style={{ position: 'fixed', top: 0, left: 0, width: 800 }}>
        <NavMenu mode="horizontal" items={SAMPLE_ITEMS} onClick={onClick} />
      </div>,
    );

    const homeEl = document.querySelector<HTMLElement>('[data-menu-key="home"]')!;
    homeEl.focus();
    expect(document.activeElement).toBe(homeEl);

    // Enter activates horizontal leaf item
    fireEvent.keyDown(homeEl, { key: 'Enter' });
    expect(onClick).toHaveBeenCalledWith(expect.objectContaining({ key: 'home' }));

    // ArrowRight moves focus to 'workspace' even when offsetParent is null (fixed / jsdom)
    fireEvent.keyDown(homeEl, { key: 'ArrowRight' });
    const workspaceEl = document.querySelector<HTMLElement>('[data-menu-key="workspace"]')!;
    expect(document.activeElement).toBe(workspaceEl);
  });

  it('Phase 2: supports click-triggered popup SubMenu, keyboard Enter/Space inside popup, Arrow traversal, and Escape focus restoration', () => {
    vi.useFakeTimers();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const onSelect = vi.fn();

    renderMenu(
      <NavMenu
        mode="vertical"
        triggerSubMenuAction="click"
        items={SAMPLE_ITEMS}
        onSelect={onSelect}
      />,
    );

    const trigger = document.querySelector<HTMLElement>('[data-menu-key="workspace"]')!;
    fireEvent.click(trigger);

    const ordersItem = document.querySelector<HTMLElement>('[role="menu"] [data-menu-key="orders"]')!;
    expect(ordersItem).toBeTruthy();

    // Pressing ArrowDown inside popup skips disabled 'audit' and focuses 'danger'
    ordersItem.focus();
    fireEvent.keyDown(ordersItem, { key: 'ArrowDown' });
    const dangerItem = document.querySelector<HTMLElement>('[role="menu"] [data-menu-key="danger"]')!;
    expect(document.activeElement).toBe(dangerItem);

    // Pressing Enter inside popup activates leaf item and closes popup
    fireEvent.keyDown(dangerItem, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'danger', selectedKeys: ['danger'] }),
    );

    // Re-open popup and press Escape -> closes popup and restores focus to trigger
    fireEvent.click(trigger);
    const reopenedOrders = document.querySelector<HTMLElement>('[role="menu"] [data-menu-key="orders"]')!;
    reopenedOrders.focus();
    fireEvent.keyDown(reopenedOrders, { key: 'Escape' });
    expect(document.activeElement).toBe(trigger);

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(consoleError).not.toHaveBeenCalled();
    expect(consoleWarn).not.toHaveBeenCalled();
    consoleError.mockRestore();
    consoleWarn.mockRestore();
    vi.useRealTimers();
  });

  it('Phase 1 & 2: preserves openKeys across inlineCollapsed transitions', () => {
    const { rerender } = renderMenu(
      <NavMenu mode="inline" items={SAMPLE_ITEMS} defaultOpenKeys={['workspace']} inlineCollapsed={false} />,
    );
    expect(screen.getByText('订单管理')).toBeTruthy();

    // Collapse to icon rail
    rerender(
      <ThemeProvider theme={createTheme()}>
        <NavMenu mode="inline" items={SAMPLE_ITEMS} defaultOpenKeys={['workspace']} inlineCollapsed={true} />
      </ThemeProvider>,
    );
    expect(document.querySelector('[data-menu-collapsed="true"]')).toBeTruthy();

    // Expand again -> 'workspace' remains open
    rerender(
      <ThemeProvider theme={createTheme()}>
        <NavMenu mode="inline" items={SAMPLE_ITEMS} defaultOpenKeys={['workspace']} inlineCollapsed={false} />
      </ThemeProvider>,
    );
    expect(screen.getByText('订单管理')).toBeTruthy();
  });

  it('Phase 4: applies sx, className, and style across both inline and horizontal modes', () => {
    const { rerender } = renderMenu(
      <NavMenu
        mode="inline"
        items={SAMPLE_ITEMS}
        className="nav-inline-custom"
        style={{ minHeight: '240px' }}
        sx={{ borderRadius: '12px' }}
      />,
    );
    const inlineRoot = document.querySelector<HTMLElement>('[data-menu-mode="inline"]')!;
    expect(inlineRoot.classList.contains('nav-inline-custom')).toBe(true);
    expect(inlineRoot.style.minHeight).toBe('240px');
    expect(window.getComputedStyle(inlineRoot).borderRadius).toBe('12px');

    rerender(
      <ThemeProvider theme={createTheme()}>
        <NavMenu
          mode="horizontal"
          items={SAMPLE_ITEMS}
          className="nav-horiz-custom"
          style={{ maxWidth: '720px' }}
          sx={{ borderRadius: '8px' }}
        />
      </ThemeProvider>,
    );
    const horizRoot = document.querySelector<HTMLElement>('[data-menu-mode="horizontal"]')!;
    expect(horizRoot.classList.contains('nav-horiz-custom')).toBe(true);
    expect(horizRoot.style.maxWidth).toBe('720px');
    expect(window.getComputedStyle(horizRoot).borderRadius).toBe('8px');
  });

  it('Phase 4: syncs NavMenu palette with host MUI ThemeProvider (brand primary + dark mode) and forwards ref/id', () => {
    const ref = React.createRef<HTMLDivElement>();
    const tealDarkTheme = createTheme({
      palette: {
        mode: 'dark',
        primary: { main: '#0F766E' },
        background: { paper: '#1A1F26', default: '#12151A' },
      },
    });

    const { rerender } = render(
      <ThemeProvider theme={tealDarkTheme}>
        <NavMenu
          ref={ref}
          id="nav-themed"
          data-testid="nav-themed-root"
          mode="inline"
          items={SAMPLE_ITEMS}
          defaultSelectedKeys={['home']}
        />
      </ThemeProvider>,
    );

    const root = screen.getByTestId('nav-themed-root');
    expect(ref.current).toBe(root);
    expect(root.id).toBe('nav-themed');
    // Unspecified `theme` prop automatically inherits host dark mode
    expect(root.getAttribute('data-menu-theme')).toBe('dark');
    expect(window.getComputedStyle(root).backgroundColor).toBe('rgb(26, 31, 38)');

    const selectedItem = root.querySelector<HTMLElement>('[data-menu-key="home"]')!;
    expect(window.getComputedStyle(selectedItem).backgroundColor).toBe('rgb(15, 118, 110)');

    // Explicit `theme="dark"` inside a light host keeps classic dark sidebar bg while syncing primary accent
    const lightTealTheme = createTheme({
      palette: { mode: 'light', primary: { main: '#0F766E' } },
    });
    rerender(
      <ThemeProvider theme={lightTealTheme}>
        <NavMenu
          ref={ref}
          data-testid="nav-themed-root"
          mode="horizontal"
          theme="dark"
          items={SAMPLE_ITEMS}
          defaultSelectedKeys={['home']}
        />
      </ThemeProvider>,
    );
    const horizRoot = screen.getByTestId('nav-themed-root');
    expect(ref.current).toBe(horizRoot);
    expect(window.getComputedStyle(horizRoot).backgroundColor).toBe('rgb(0, 21, 41)');
  });

  it('Phase 5: supports combined accordion + multiple selection + dynamic inlineIndent + inlineCollapsed without injecting new <style> tags', () => {
    const onSelect = vi.fn();
    const onDeselect = vi.fn();

    const { rerender } = renderMenu(
      <NavMenu
        mode="inline"
        accordion
        multiple
        inlineIndent={20}
        items={SAMPLE_ITEMS}
        defaultOpenKeys={['workspace']}
        defaultSelectedKeys={['home']}
        onSelect={onSelect}
        onDeselect={onDeselect}
      />,
    );

    // Multi-select a child item inside opened accordion submenu
    const ordersItem = document.querySelector<HTMLElement>(
      '[data-menu-key="orders"]',
    )!;
    expect(ordersItem.style.paddingLeft).toBe('36px');
    fireEvent.click(ordersItem);
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({
        key: 'orders',
        selectedKeys: expect.arrayContaining(['home', 'orders']),
      }),
    );

    // Deselect `home` while `orders` stays selected
    fireEvent.click(document.querySelector<HTMLElement>('[data-menu-key="home"]')!);
    expect(onDeselect).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'home', selectedKeys: ['orders'] }),
    );

    const styleCountAfterWarmup = document.head.querySelectorAll('style').length;

    // Dynamically changing inlineIndent updates inline paddingLeft with zero new <style> injections
    const theme = createTheme();
    for (const indent of [24, 30, 36, 42]) {
      rerender(
        <ThemeProvider theme={theme}>
          <NavMenu
            mode="inline"
            accordion
            multiple
            inlineIndent={indent}
            items={SAMPLE_ITEMS}
            defaultOpenKeys={['workspace']}
            defaultSelectedKeys={['home']}
            onSelect={onSelect}
            onDeselect={onDeselect}
          />
        </ThemeProvider>,
      );
      const updatedOrders = document.querySelector<HTMLElement>(
        '[data-menu-key="orders"]',
      )!;
      expect(updatedOrders.style.paddingLeft).toBe(`${indent + 16}px`);
    }

    expect(document.head.querySelectorAll('style').length).toBe(
      styleCountAfterWarmup,
    );
  });
});
