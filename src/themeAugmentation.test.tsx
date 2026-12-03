import React from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { afterEach, describe, expect, it } from 'vitest';
import type {} from './themeAugmentation';
import {
  CalendarPanel,
  calendarPanelClasses,
  DataGridPro,
  DatePicker,
  datePickerClasses,
  gridClasses,
  messageClasses,
  NavMenu,
  navMenuClasses,
  RangePicker,
  rangePickerClasses,
  Select,
  selectClasses,
  Splitter,
  splitterClasses,
  Tree,
  treeClasses,
  useMessage,
} from './index';

afterEach(() => {
  cleanup();
});

describe('mui-pro-kit — Full-Kit MUI Theme Integration, cssVariables, Scoping & A11y Forwarding', () => {
  it('applies typed defaultProps and styleOverrides across all MuiPro* components via themeAugmentation', () => {
    const customTheme = createTheme({
      components: {
        MuiDataGrid: {
          defaultProps: {
            density: 'compact',
          },
          styleOverrides: {
            root: {
              borderRadius: '14px',
            },
          },
        },
        MuiProDatePicker: {
          defaultProps: {
            placeholder: '主题默认日期',
          },
          styleOverrides: {
            root: {
              letterSpacing: '1px',
            },
            trigger: {
              borderRadius: '10px',
            },
          },
        },
        MuiProRangePicker: {
          defaultProps: {
            placeholder: ['主题开始', '主题结束'],
          },
          styleOverrides: {
            root: {
              letterSpacing: '2px',
            },
          },
        },
        MuiProCalendarPanel: {
          defaultProps: {
            fullscreen: false,
          },
          styleOverrides: {
            root: {
              borderRadius: '16px',
            },
          },
        },
        MuiProNavMenu: {
          defaultProps: {
            mode: 'horizontal',
          },
          styleOverrides: {
            root: {
              borderRadius: '8px',
            },
          },
        },
        MuiProSelect: {
          defaultProps: {
            placeholder: '主题默认下拉',
          },
          styleOverrides: {
            root: {
              borderRadius: '12px',
            },
          },
        },
        MuiProSplitter: {
          defaultProps: {
            layout: 'vertical',
          },
          styleOverrides: {
            root: {
              borderRadius: '9px',
            },
          },
        },
        MuiProTree: {
          defaultProps: {
            emptyText: '主题自定义空树',
          },
          styleOverrides: {
            root: {
              letterSpacing: '1px',
            },
          },
        },
      },
    });

    render(
      <ThemeProvider theme={customTheme}>
        <DataGridPro
          data-testid="kit-grid"
          rows={[{ id: 1, name: 'Alpha' }]}
          columns={[{ field: 'name', headerName: '名称', width: 120 }]}
        />
        <DatePicker data-testid="kit-date" />
        <RangePicker data-testid="kit-range" />
        <CalendarPanel data-testid="kit-calendar" />
        <NavMenu
          data-testid="kit-nav"
          items={[{ key: 'home', label: '首页' }]}
        />
        <Select
          data-testid="kit-select"
          options={[{ value: 'a', label: 'A' }]}
        />
        <Splitter data-testid="kit-splitter">
          <Splitter.Panel>One</Splitter.Panel>
          <Splitter.Panel>Two</Splitter.Panel>
        </Splitter>
        <Tree data-testid="kit-tree" treeData={[]} />
      </ThemeProvider>,
    );

    const gridEl = screen.getByTestId('kit-grid');
    expect(gridEl.classList.contains(gridClasses.root)).toBe(true);
    expect(gridEl.getAttribute('data-density')).toBe('compact');
    expect(window.getComputedStyle(gridEl).borderRadius).toBe('14px');

    const dateEl = screen.getByTestId('kit-date');
    expect(dateEl.classList.contains(datePickerClasses.root)).toBe(true);
    expect(screen.getByPlaceholderText('主题默认日期')).toBeTruthy();
    expect(window.getComputedStyle(dateEl).letterSpacing).toBe('1px');
    const dateTrigger = dateEl.querySelector(`.${datePickerClasses.trigger}`);
    expect(dateTrigger).not.toBeNull();
    expect(window.getComputedStyle(dateTrigger!).borderRadius).toBe('10px');

    const rangeEl = screen.getByTestId('kit-range');
    expect(rangeEl.classList.contains(rangePickerClasses.root)).toBe(true);
    expect(screen.getByPlaceholderText('主题开始')).toBeTruthy();
    expect(screen.getByPlaceholderText('主题结束')).toBeTruthy();
    expect(window.getComputedStyle(rangeEl).letterSpacing).toBe('2px');

    const calEl = screen.getByTestId('kit-calendar');
    expect(calEl.classList.contains(calendarPanelClasses.root)).toBe(true);
    expect(window.getComputedStyle(calEl).borderRadius).toBe('16px');

    const navEl = screen.getByTestId('kit-nav');
    expect(navEl.classList.contains(navMenuClasses.root)).toBe(true);
    expect(navEl.classList.contains(navMenuClasses.horizontal)).toBe(true);
    expect(navEl.getAttribute('data-menu-mode')).toBe('horizontal');
    expect(window.getComputedStyle(navEl).borderRadius).toBe('8px');

    const selectEl = screen.getByTestId('kit-select');
    expect(selectEl.classList.contains(selectClasses.root)).toBe(true);
    expect(selectEl.textContent).toContain('主题默认下拉');
    expect(window.getComputedStyle(selectEl).borderRadius).toBe('12px');

    const splitterEl = screen.getByTestId('kit-splitter');
    expect(splitterEl.classList.contains(splitterClasses.root)).toBe(true);
    expect(splitterEl.classList.contains(splitterClasses.vertical)).toBe(true);
    expect(splitterEl.getAttribute('data-splitter-layout')).toBe('vertical');
    expect(window.getComputedStyle(splitterEl).borderRadius).toBe('9px');

    const treeEl = screen.getByTestId('kit-tree');
    expect(treeEl.classList.contains(treeClasses.root)).toBe(true);
    expect(treeEl.textContent).toContain('主题自定义空树');
    expect(window.getComputedStyle(treeEl).letterSpacing).toBe('1px');
  });

  it('applies MuiProMessage defaultProps, styleOverrides, and semantic messageClasses', () => {
    const messageTheme = createTheme({
      components: {
        MuiProMessage: {
          defaultProps: {
            top: 64,
          },
          styleOverrides: {
            root: {
              letterSpacing: '1px',
            },
            notice: {
              borderRadius: '18px',
            },
          },
        },
      },
    });

    let trigger: (() => void) | null = null;
    const MessageProbe: React.FC = () => {
      const [api, holder] = useMessage();
      trigger = () => {
        api.success({ content: '主题化通知', duration: 0, key: 'themed-msg' });
      };
      return <>{holder}</>;
    };

    render(
      <ThemeProvider theme={messageTheme}>
        <MessageProbe />
      </ThemeProvider>,
    );

    act(() => {
      trigger?.();
    });

    const container = screen.getByTestId('mui-message-container');
    expect(container.classList.contains(messageClasses.root)).toBe(true);
    expect(container.style.top).toBe('64px');
    expect(window.getComputedStyle(container).letterSpacing).toBe('1px');

    const notice = container.querySelector(`.${messageClasses.notice}`);
    expect(notice).not.toBeNull();
    expect(window.getComputedStyle(notice!).borderRadius).toBe('18px');
    expect(container.querySelector(`.${messageClasses.icon}`)).not.toBeNull();
    expect(container.querySelector(`.${messageClasses.content}`)).not.toBeNull();
  });

  it('scopes DatePicker tabular styles without injecting unscoped global CSS rules', () => {
    const theme = createTheme();
    render(
      <ThemeProvider theme={theme}>
        <DatePicker data-testid="scoped-date" />
        <RangePicker data-testid="scoped-range" />
        <CalendarPanel data-testid="scoped-cal" />
      </ThemeProvider>,
    );

    const styleTags = Array.from(document.head.querySelectorAll('style'));
    const allCss = styleTags.map((el) => el.textContent ?? '').join('\n');
    // Unscoped global selectors would appear as `}.tabular-nums{` or start-of-sheet `.tabular-nums{`
    expect(/(?:^|[},])\s*\.tabular-nums\s*\{/.test(allCss)).toBe(false);
    expect(/(?:^|[},])\s*\.font-mono-tabular\s*\{/.test(allCss)).toBe(false);
  });

  it('renders DataGridPro cleanly under createTheme({ cssVariables: true }) and forwards native aria-* attributes', () => {
    const cssVarsTheme = createTheme({ cssVariables: true });

    render(
      <ThemeProvider theme={cssVarsTheme}>
        <DataGridPro
          id="a11y-grid"
          data-testid="a11y-grid"
          aria-label="自定义表格"
          aria-labelledby="grid-title"
          aria-describedby="grid-desc"
          rows={[{ id: 1, name: 'Alice' }]}
          columns={[{ field: 'name', headerName: '姓名', width: 140 }]}
        />
        <Tree
          id="a11y-tree"
          data-testid="a11y-tree"
          aria-label="组织树"
          aria-describedby="tree-desc"
          treeData={[{ key: '1', title: '研发部' }]}
        />
        <Select
          id="a11y-select"
          data-testid="a11y-select"
          aria-label="状态选择"
          aria-labelledby="select-title"
          aria-describedby="select-desc"
          options={[{ value: 'ok', label: '正常' }]}
        />
        <DatePicker
          id="a11y-date"
          data-testid="a11y-date"
          aria-label="出生日期"
          aria-describedby="date-desc"
        />
        <Splitter
          id="a11y-splitter"
          data-testid="a11y-splitter"
          aria-label="双栏布局"
          aria-describedby="splitter-desc"
        >
          <Splitter.Panel>Left</Splitter.Panel>
          <Splitter.Panel>Right</Splitter.Panel>
        </Splitter>
      </ThemeProvider>,
    );

    const grid = screen.getByTestId('a11y-grid');
    expect(grid.id).toBe('a11y-grid');
    expect(grid.getAttribute('aria-label')).toBe('自定义表格');
    expect(grid.getAttribute('aria-labelledby')).toBe('grid-title');
    expect(grid.getAttribute('aria-describedby')).toBe('grid-desc');
    expect(grid.textContent).toContain('Alice');

    const tree = screen.getByTestId('a11y-tree');
    expect(tree.id).toBe('a11y-tree');
    expect(tree.getAttribute('aria-label')).toBe('组织树');
    expect(tree.getAttribute('aria-describedby')).toBe('tree-desc');

    const select = screen.getByTestId('a11y-select');
    expect(select.id).toBe('a11y-select');
    expect(select.getAttribute('aria-label')).toBe('状态选择');
    expect(select.getAttribute('aria-labelledby')).toBe('select-title');
    expect(select.getAttribute('aria-describedby')).toBe('select-desc');

    const dateInput = screen.getByLabelText('出生日期');
    expect(dateInput.getAttribute('aria-describedby')).toBe('date-desc');

    const splitter = screen.getByTestId('a11y-splitter');
    expect(splitter.getAttribute('aria-label')).toBe('双栏布局');
    expect(splitter.getAttribute('aria-describedby')).toBe('splitter-desc');
  });
});
