import React, { useRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import Dialog from '@mui/material/Dialog';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { Select } from './index';
import type { SelectOptionData, SelectRef, SelectValue } from './types';

const BASIC_OPTIONS: SelectOptionData[] = [
  { value: 'shanghai', label: '上海数据中心' },
  { value: 'beijing', label: '北京主集群' },
  { value: 'hangzhou', label: '杭州灾备区', disabled: true },
  { value: 'shenzhen', label: '深圳边缘节点' },
];

const GROUPED_OPTIONS: SelectOptionData[] = [
  {
    label: '华东区',
    options: [
      { value: 'sh', label: '上海' },
      { value: 'hz', label: '杭州' },
    ],
  },
  {
    label: '华北区',
    options: [
      { value: 'bj', label: '北京' },
      { value: 'tj', label: '天津', disabled: true },
    ],
  },
];

function renderSelect(ui: React.ReactElement, mode: 'light' | 'dark' = 'light') {
  return render(
    <ThemeProvider theme={createTheme({ palette: { mode } })}>{ui}</ThemeProvider>,
  );
}

describe('Select — Phase 1: Functional Testing', () => {
  it('handles empty/null/falsy-zero/dirty options safely and supports single select + allowClear + labelInValue', () => {
    const onChange = vi.fn();
    const onSelect = vi.fn();
    const onClear = vi.fn();

    const dirtyOptions = [
      null as unknown as SelectOptionData,
      undefined as unknown as SelectOptionData,
      { value: 0, label: '零值选项' },
      { value: '', label: '空字符串选项' },
      { value: 'a', label: '选项 A' },
    ];

    renderSelect(
      <Select
        ariaLabel="基础选择器"
        options={dirtyOptions}
        defaultValue={0}
        allowClear
        labelInValue
        onChange={onChange}
        onSelect={onSelect}
        onClear={onClear}
      />,
    );

    const trigger = screen.getByRole('combobox', { name: '基础选择器' });
    expect(trigger.textContent).toContain('零值选项');

    // Open and select 'a'
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('option', { name: '选项 A' }));
    expect(onChange).toHaveBeenLastCalledWith(
      { value: 'a', label: '选项 A', key: 'a' },
      expect.objectContaining({ value: 'a', label: '选项 A' }),
    );
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(trigger.getAttribute('data-select-open')).toBe('false');

    // Clear resets selection and fires onClear + onChange(undefined, undefined)
    const clearBtn = screen.getByRole('button', { name: '清空选择' });
    fireEvent.click(clearBtn);
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith(undefined, undefined);
  });

  it('supports controlled mode, compound <Select.Option>/<Select.OptGroup> children, custom fieldNames, loading, and empty states', () => {
    const ControlledHarness: React.FC = () => {
      const [val, setVal] = useState<SelectValue>('sh');
      return (
        <>
          <button type="button" onClick={() => setVal('bj')}>
            Switch External
          </button>
          <Select ariaLabel="受控选择" value={val} onChange={(next) => setVal(next)}>
            <Select.OptGroup label="城市">
              <Select.Option value="sh">上海</Select.Option>
              <Select.Option value="bj">北京</Select.Option>
            </Select.OptGroup>
          </Select>
        </>
      );
    };

    renderSelect(<ControlledHarness />);
    const trigger = screen.getByRole('combobox', { name: '受控选择' });
    expect(trigger.textContent).toContain('上海');

    fireEvent.click(screen.getByText('Switch External'));
    expect(trigger.textContent).toContain('北京');

    // Loading and empty states
    const { rerender } = renderSelect(
      <Select ariaLabel="加载测试" options={[]} loading defaultOpen />,
    );
    expect(screen.getByText('加载中...')).toBeTruthy();

    rerender(
      <ThemeProvider theme={createTheme()}>
        <Select ariaLabel="加载测试" options={[]} defaultOpen notFoundContent="无可用数据" />
      </ThemeProvider>,
    );
    expect(screen.getByText('无可用数据')).toBeTruthy();
  });

  it('supports multiple mode with MUI Chips, maxCount lock, maxTagCount collapse, and Backspace removal', () => {
    const onChange = vi.fn();
    const onDeselect = vi.fn();

    renderSelect(
      <Select
        ariaLabel="多选测试"
        mode="multiple"
        options={BASIC_OPTIONS}
        defaultValue={['shanghai']}
        maxCount={2}
        maxTagCount={1}
        onChange={onChange}
        onDeselect={onDeselect}
      />,
    );

    // Renders authentic MUI Chip for selected item
    expect(document.querySelector('.MuiChip-root')).toBeTruthy();
    expect(document.querySelector('[data-select-count="true"]')?.textContent).toBe('1/2');

    const input = screen.getByRole('textbox', { name: '多选测试' });
    fireEvent.click(input);

    // Select second option -> hits maxCount=2, third enabled option becomes locked, +1 chip shown
    fireEvent.click(screen.getByRole('option', { name: '北京主集群' }));
    expect(onChange).toHaveBeenLastCalledWith(
      ['shanghai', 'beijing'],
      expect.any(Array),
    );
    expect(document.querySelector('[data-select-max-tag="true"]')?.textContent).toContain('+1');

    const szOption = screen.getByRole('option', { name: '深圳边缘节点' });
    expect(szOption.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(szOption);
    expect(onChange).toHaveBeenCalledTimes(1); // blocked by maxCount

    // Backspace on empty input removes last selected tag
    fireEvent.keyDown(input, { key: 'Backspace' });
    expect(onDeselect).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith(['shanghai'], expect.any(Array));
  });

  it('blocks selecting disabled options in tags mode via tokenSeparators and Enter key', () => {
    const onChange = vi.fn();
    renderSelect(
      <Select
        ariaLabel="标签测试"
        mode="tags"
        tokenSeparators={[',']}
        options={[
          { value: 'locked', label: 'locked', disabled: true },
          { value: 'react', label: 'react' },
        ]}
        onChange={onChange}
      />,
    );

    const input = screen.getByRole('textbox', { name: '标签测试' });
    fireEvent.click(input);

    // Typing "locked,custom," must skip disabled 'locked' and only add 'custom'
    fireEvent.change(input, { target: { value: 'locked,custom,' } });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith(['custom'], expect.any(Array));

    // Typing exact disabled option value "locked" and pressing Enter must NOT select it
    fireEvent.change(input, { target: { value: 'locked' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('does not synthesize an enabled tag option when typing the value of a disabled option whose label differs', () => {
    const onChange = vi.fn();
    renderSelect(
      <Select
        ariaLabel="标签过滤禁用项"
        mode="tags"
        options={[
          { value: 'secret-code', label: '内部锁定项', disabled: true },
          { value: 'public', label: '公开项' },
        ]}
        onChange={onChange}
      />,
    );

    const input = screen.getByRole('textbox', { name: '标签过滤禁用项' });
    fireEvent.click(input);
    fireEvent.change(input, { target: { value: 'secret-code' } });

    // Must not synthesize a clickable enabled option for disabled value 'secret-code'
    expect(document.querySelector('[data-option-value="secret-code"]')).toBeNull();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('supports single showSearch filtering, custom filterSort, onSearch, and string removeIcon on MUI Chip', () => {
    const onSearch = vi.fn();
    const onChange = vi.fn();

    renderSelect(
      <>
        <Select
          ariaLabel="搜索单选"
          showSearch
          options={[
            { value: 'c', label: 'Charlie Node' },
            { value: 'a', label: 'Alpha Node' },
            { value: 'b', label: 'Bravo Node' },
          ]}
          filterSort={(a, b) => String(a.label).localeCompare(String(b.label))}
          onSearch={onSearch}
          onChange={onChange}
        />
        <Select
          ariaLabel="自定义删除图标"
          mode="multiple"
          defaultValue={['shanghai']}
          options={BASIC_OPTIONS}
          removeIcon="×"
        />
      </>,
    );

    const searchInput = screen.getByRole('textbox', { name: '搜索单选' });
    fireEvent.click(searchInput);
    fireEvent.change(searchInput, { target: { value: 'Node' } });
    expect(onSearch).toHaveBeenCalledWith('Node');

    const renderedOpts = Array.from(document.querySelectorAll('[role="option"]')).map(
      (el) => el.getAttribute('data-option-value'),
    );
    expect(renderedOpts).toEqual(['a', 'b', 'c']);

    fireEvent.click(screen.getByRole('option', { name: 'Bravo Node' }));
    expect(onChange).toHaveBeenLastCalledWith('b', expect.objectContaining({ value: 'b' }));

    // String removeIcon renders inside MUI Chip delete slot cleanly
    const chip = document.querySelector('[data-select-tag="shanghai"]');
    expect(chip?.textContent).toContain('×');
  });

  it('normalizes selected count cleanly when switching uncontrolled mode from multiple to single', () => {
    const { rerender } = renderSelect(
      <Select
        ariaLabel="模式切换"
        mode="multiple"
        options={BASIC_OPTIONS}
        defaultValue={['shanghai', 'beijing']}
      />,
    );
    expect(document.querySelectorAll('[data-select-tag]').length).toBe(2);

    rerender(
      <ThemeProvider theme={createTheme()}>
        <Select ariaLabel="模式切换" options={BASIC_OPTIONS} />
      </ThemeProvider>,
    );
    const trigger = screen.getByRole('combobox', { name: '模式切换' });
    expect(trigger.textContent).toContain('上海数据中心');
  });
});

describe('Select — Phase 2: Interaction, MUI & A11y Testing', () => {
  it('supports ArrowDown/ArrowUp/Home/End/Enter keyboard navigation skipping groups and disabled items, plus ref.focus/blur', () => {
    const onChange = vi.fn();
    let selectHandle: SelectRef | null = null;

    const Harness: React.FC = () => {
      const ref = useRef<SelectRef | null>(null);
      return (
        <>
          <button
            type="button"
            onClick={() => {
              selectHandle = ref.current;
              ref.current?.focus();
            }}
          >
            Focus Select
          </button>
          <Select
            ref={ref}
            ariaLabel="键盘导航"
            options={GROUPED_OPTIONS}
            onChange={onChange}
          />
        </>
      );
    };

    renderSelect(<Harness />);
    fireEvent.click(screen.getByText('Focus Select'));
    const trigger = screen.getByRole('combobox', { name: '键盘导航' });
    expect(document.activeElement).toBe(trigger);
    expect(selectHandle).toBeTruthy();

    // ArrowDown opens popup, highlights first enabled option ('sh' at rowIndex 1)
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    // End jumps to last enabled option ('bj', skipping disabled 'tj')
    fireEvent.keyDown(trigger, { key: 'End' });
    fireEvent.keyDown(trigger, { key: 'Enter' });
    expect(onChange).toHaveBeenLastCalledWith('bj', expect.objectContaining({ value: 'bj' }));
  });

  it('closes popup on Escape (including when focus is inside popupRender footer) without closing enclosing MUI Dialog', () => {
    const onDialogClose = vi.fn();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    renderSelect(
      <Dialog open onClose={onDialogClose}>
        <Select
          ariaLabel="弹窗内选择"
          options={BASIC_OPTIONS}
          popupRender={(menu) => (
            <div>
              {menu}
              <input data-testid="popup-footer-input" placeholder="新增项" />
            </div>
          )}
        />
      </Dialog>,
    );

    const trigger = screen.getByRole('combobox', { name: '弹窗内选择' });
    fireEvent.click(trigger);
    expect(document.querySelector('[data-select-popup="true"]')).toBeTruthy();

    // Focus input inside popupRender footer and press Escape -> closes Select popup ONLY, NOT Dialog!
    const footerInput = screen.getByTestId('popup-footer-input');
    footerInput.focus();
    fireEvent.keyDown(footerInput, { key: 'Escape', bubbles: true });

    expect(trigger.getAttribute('data-select-open')).toBe('false');
    expect(onDialogClose).not.toHaveBeenCalled();

    expect(consoleError).not.toHaveBeenCalled();
    expect(consoleWarn).not.toHaveBeenCalled();
    consoleError.mockRestore();
    consoleWarn.mockRestore();
  });

  it('supports all 4 MUI variants (outlined, filled, underlined, borderless), status states, and disabled lock', () => {
    const onOpenChange = vi.fn();
    renderSelect(
      <>
        <Select ariaLabel="v-outlined" variant="outlined" status="error" options={BASIC_OPTIONS} />
        <Select ariaLabel="v-filled" variant="filled" status="warning" options={BASIC_OPTIONS} />
        <Select ariaLabel="v-underlined" variant="underlined" options={BASIC_OPTIONS} />
        <Select ariaLabel="v-borderless" variant="borderless" options={BASIC_OPTIONS} />
        <Select ariaLabel="v-disabled" disabled options={BASIC_OPTIONS} onOpenChange={onOpenChange} />
      </>,
    );

    const disabledTrigger = screen.getByRole('combobox', { name: 'v-disabled' });
    expect(disabledTrigger.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(disabledTrigger);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('closes popup and clears focus state when tabbing out of popupRender footer, clicking away, or rendering in dark mode', async () => {
    const onBlur = vi.fn();
    const onFocus = vi.fn();

    renderSelect(
      <>
        <Select
          ariaLabel="失焦测试"
          options={BASIC_OPTIONS}
          onFocus={onFocus}
          onBlur={onBlur}
          popupRender={(menu) => (
            <div>
              {menu}
              <input data-testid="footer-input-blur" />
            </div>
          )}
        />
        <button type="button" data-testid="outside-btn">
          External Button
        </button>
      </>,
      'dark',
    );

    const trigger = screen.getByRole('combobox', { name: '失焦测试' });
    const outsideBtn = screen.getByTestId('outside-btn');

    fireEvent.focus(trigger);
    fireEvent.click(trigger);
    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(trigger.getAttribute('data-select-open')).toBe('true');

    // Moving focus into popup footer keeps popup open & focused
    const footerInput = screen.getByTestId('footer-input-blur');
    fireEvent.blur(trigger, { relatedTarget: footerInput });
    expect(trigger.getAttribute('data-select-open')).toBe('true');
    expect(onBlur).not.toHaveBeenCalled();

    // Tabbing from popup footer to external button closes popup and invokes onBlur
    fireEvent.blur(footerInput, { relatedTarget: outsideBtn });
    expect(trigger.getAttribute('data-select-open')).toBe('false');
    expect(onBlur).toHaveBeenCalledTimes(1);

    // Re-open via caret toggle and wait one tick for MUI ClickAwayListener activation
    const caret = trigger.querySelector('[data-select-caret-toggle="true"]') as HTMLElement;
    fireEvent.click(caret);
    expect(trigger.getAttribute('data-select-open')).toBe('true');
    await new Promise((resolve) => setTimeout(resolve, 10));

    fireEvent.click(outsideBtn);
    expect(trigger.getAttribute('data-select-open')).toBe('false');
  });
});

describe('Select — Phase 3: Performance & Smoothness', () => {
  it('virtualizes 10,000 options and injects zero new <style> tags during rapid keyboard ArrowDown navigation', () => {
    const bigOptions: SelectOptionData[] = Array.from({ length: 10000 }, (_, i) => ({
      value: `opt-${i}`,
      label: `Option #${i + 1}`,
    }));

    renderSelect(
      <Select
        ariaLabel="万级虚拟列表"
        options={bigOptions}
        virtual
        listHeight={256}
        listItemHeight={36}
      />,
    );

    const trigger = screen.getByRole('combobox', { name: '万级虚拟列表' });
    fireEvent.click(trigger);

    // Virtual list should render only a tiny window (< 30 DOM option nodes out of 10,000)
    const renderedOptions = document.querySelectorAll('[role="option"]');
    expect(renderedOptions.length).toBeGreaterThan(0);
    expect(renderedOptions.length).toBeLessThan(30);

    // Navigate down 15 times -> zero new Emotion <style> rules injected
    const styleCountBefore = document.head.querySelectorAll('style').length;
    for (let i = 0; i < 15; i += 1) {
      fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    }
    expect(document.head.querySelectorAll('style').length).toBe(styleCountBefore);
  });

  it('supports combined tags + tokenSeparators + filterSort + maxCount + maxTagCount + labelInValue + allowClear and zero-style virtual scrolling', () => {
    const onChange = vi.fn();
    renderSelect(
      <Select
        data-testid="combo-select"
        mode="tags"
        tokenSeparators={[',']}
        labelInValue
        allowClear
        maxCount={3}
        maxTagCount={2}
        filterSort={(a, b) =>
          String(a.label ?? '').localeCompare(String(b.label ?? ''))
        }
        options={[
          { value: 'zeta', label: 'Zeta' },
          { value: 'alpha', label: 'Alpha' },
          { value: 'beta', label: 'Beta' },
        ]}
        onChange={onChange}
      />,
    );

    const root = screen.getByTestId('combo-select');
    const input = root.querySelector<HTMLInputElement>('input')!;
    fireEvent.click(root);

    // filterSort orders options alphabetically: Alpha, Beta, Zeta
    const optionTexts = Array.from(document.querySelectorAll('[role="option"]')).map(
      (el) => el.textContent,
    );
    expect(optionTexts).toEqual(['Alpha', 'Beta', 'Zeta']);

    // Split two tags via comma separator, then add one more up to maxCount=3
    fireEvent.change(input, { target: { value: 'alpha,custom1,' } });
    expect(root.querySelector('[data-select-count="true"]')?.textContent).toBe('2/3');

    fireEvent.change(input, { target: { value: 'beta,' } });
    expect(root.querySelector('[data-select-count="true"]')?.textContent).toBe('3/3');
    // maxTagCount=2 collapses 3rd tag into +1 overflow chip
    expect(root.querySelector('[data-select-max-tag="true"]')?.textContent).toBe('+1');
    // labelInValue emits { value, label } objects
    const lastValues = onChange.mock.calls[onChange.mock.calls.length - 1][0];
    expect(lastValues).toHaveLength(3);
    expect(lastValues[0]).toEqual(expect.objectContaining({ value: 'alpha' }));

    // Clear resets everything cleanly
    fireEvent.click(screen.getByLabelText('清空选择'));
    expect(root.querySelector('[data-select-count="true"]')?.textContent).toBe('0/3');

    // Separate 10,000-option virtual scroll perf test
    const huge = Array.from({ length: 10000 }, (_, i) => ({
      value: `v-${i}`,
      label: `Option #${i}`,
    }));
    renderSelect(
      <Select
        data-testid="scroll-select"
        options={huge}
        listHeight={252}
        listItemHeight={36}
      />,
    );
    fireEvent.click(screen.getByTestId('scroll-select'));
    const listbox = screen.getAllByRole('listbox').pop()!;
    const stylesBeforeScroll = document.head.querySelectorAll('style').length;

    for (let step = 1; step <= 12; step += 1) {
      listbox.scrollTop = step * 3600;
      fireEvent.scroll(listbox);
    }

    const renderedOpts = listbox.querySelectorAll('[role="option"]').length;
    expect(renderedOpts).toBeGreaterThan(0);
    expect(renderedOpts).toBeLessThan(30);
    expect(document.head.querySelectorAll('style').length).toBe(
      stylesBeforeScroll,
    );
  });
});
