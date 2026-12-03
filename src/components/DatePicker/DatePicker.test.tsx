import React, { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import Dialog from '@mui/material/Dialog';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { CalendarPanel, DatePicker, RangePicker } from './index';
import type { DateRangeValue } from './types';

function renderWithTheme(ui: React.ReactElement) {
  return render(<ThemeProvider theme={createTheme()}>{ui}</ThemeProvider>);
}

describe('DatePicker, RangePicker & CalendarPanel — Phases 1-4 Testing', () => {
  it('Phase 1: DatePicker handles controlled/uncontrolled selection, manual input, disabledDate, clear, and needConfirm', () => {
    const onChange = vi.fn();
    const onOk = vi.fn();

    renderWithTheme(
      <DatePicker
        defaultValue={new Date(2026, 4, 10)}
        minDate={new Date(2026, 4, 5)}
        maxDate={new Date(2026, 4, 20)}
        needConfirm
        onChange={onChange}
        onOk={onOk}
      />,
    );

    const input = screen.getByRole('textbox') as HTMLInputElement;
    expect(input.value).toBe('2026-05-10');

    // Open popup and click May 15 -> draft updates, onChange NOT called until 确定
    fireEvent.click(input);
    const day15 = document.querySelector<HTMLButtonElement>('[data-date-key="2026-05-15"]')!;
    expect(day15).toBeTruthy();
    fireEvent.click(day15);
    expect(onChange).not.toHaveBeenCalled();

    // Disabled day before minDate (May 2) is disabled
    const day2 = document.querySelector<HTMLButtonElement>('[data-date-key="2026-05-02"]')!;
    expect(day2.disabled).toBe(true);

    // Click 确定 commits value and fires onChange + onOk
    fireEvent.click(screen.getByRole('button', { name: '确定' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][1]).toBe('2026-05-15');
    expect(onOk).toHaveBeenCalledTimes(1);

    // Clear button resets value to null
    const clearBtn = document.querySelector<HTMLButtonElement>('[aria-label="清空日期"]')!;
    fireEvent.click(clearBtn);
    expect(onChange).toHaveBeenLastCalledWith(null, '');
    expect(input.value).toBe('');
  });

  it('Phase 1 & 2: DatePicker multiple mode is keyboard-focusable and supports toggling multiple dates', () => {
    const onChange = vi.fn();
    renderWithTheme(
      <DatePicker
        multiple
        defaultValue={[new Date(2026, 4, 10)]}
        onChange={onChange}
        ariaLabel="多选日期"
      />,
    );

    const trigger = screen.getByRole('combobox', { name: '多选日期' });
    expect(trigger.tabIndex).toBe(0);

    // Pressing Enter opens the popup
    fireEvent.keyDown(trigger, { key: 'Enter' });
    const day12 = document.querySelector<HTMLButtonElement>('[data-date-key="2026-05-12"]')!;
    expect(day12).toBeTruthy();

    fireEvent.click(day12);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][1]).toEqual(['2026-05-10', '2026-05-12']);
  });

  it('Phase 1: RangePicker honors disabledDate on presets and avoids stale closure when clearing partial-disabled controlled range', () => {
    const onChange = vi.fn();
    const ControlledRangeHarness: React.FC = () => {
      const [val, setVal] = useState<DateRangeValue | null>([
        new Date(2026, 4, 1),
        new Date(2026, 4, 5),
      ]);
      return (
        <>
          <button
            type="button"
            onClick={() => setVal([new Date(2026, 4, 10), new Date(2026, 4, 20)])}
          >
            Update External
          </button>
          <RangePicker
            value={val}
            disabled={[true, false]}
            disabledDate={(d) => d.getDate() === 25}
            presets={[
              {
                label: 'Blocked Preset',
                value: [new Date(2026, 4, 10), new Date(2026, 4, 25)],
              },
            ]}
            onChange={(next, strs) => {
              onChange(next, strs);
              setVal(next);
            }}
          />
        </>
      );
    };

    renderWithTheme(<ControlledRangeHarness />);

    // Update controlled value externally while popup is closed
    fireEvent.click(screen.getByText('Update External'));

    // Click Clear -> locked start date must stay 2026-05-10 (NOT stale 2026-05-01!)
    const clearRangeBtn = document.querySelector<HTMLButtonElement>('[aria-label="清空日期范围"]')!;
    fireEvent.click(clearRangeBtn);
    expect(onChange).toHaveBeenLastCalledWith(
      [expect.any(Date), null],
      ['2026-05-10', ''],
    );

    // Open popup on end input and click preset containing disabled date (25th) -> must be blocked
    const endInput = screen.getByLabelText('结束日期');
    fireEvent.click(endInput);
    const callCountBeforePreset = onChange.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Blocked Preset' }));
    expect(onChange.mock.calls.length).toBe(callCountBeforePreset);
  });

  it('Phase 2: Escape closes open DatePicker popup without closing an enclosing MUI Dialog', () => {
    const onDialogClose = vi.fn();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    renderWithTheme(
      <Dialog open onClose={onDialogClose}>
        <DatePicker defaultValue={new Date(2026, 4, 10)} />
      </Dialog>,
    );

    const input = screen.getByRole('textbox');
    fireEvent.click(input);
    expect(document.querySelector('[data-date-popup="single"]')).toBeTruthy();

    // Press Escape while popup is open -> closes popup, NOT Dialog!
    fireEvent.keyDown(input, { key: 'Escape', bubbles: true });
    expect(onDialogClose).not.toHaveBeenCalled();

    expect(consoleError).not.toHaveBeenCalled();
    expect(consoleWarn).not.toHaveBeenCalled();
    consoleError.mockRestore();
    consoleWarn.mockRestore();
  });

  it('Phase 1 & 2: CalendarPanel switches month/year modes and selects dates accurately', () => {
    const onSelect = vi.fn();
    renderWithTheme(
      <CalendarPanel defaultValue={new Date(2026, 4, 10)} onSelect={onSelect} />,
    );

    fireEvent.click(document.querySelector('[data-cal-date="2026-05-18"]')!);
    expect(onSelect).toHaveBeenCalledWith(expect.any(Date), { source: 'date' });

    // Switch to year view and select August (index 7)
    fireEvent.click(screen.getByRole('button', { name: '年' }));
    fireEvent.click(document.querySelector('[data-cal-month="7"]')!);
    expect(onSelect).toHaveBeenLastCalledWith(expect.any(Date), { source: 'month' });
  });

  it('Phase 4: DatePicker, RangePicker, and CalendarPanel apply sx, className, style, id, and forwardRef cleanly', () => {
    const dpRef = React.createRef<HTMLDivElement>();
    const rpRef = React.createRef<HTMLDivElement>();
    const calRef = React.createRef<HTMLDivElement>();

    renderWithTheme(
      <>
        <DatePicker
          ref={dpRef}
          id="dp-id"
          data-testid="dp-styled"
          className="dp-custom"
          style={{ marginTop: '6px' }}
          sx={{ maxWidth: '320px' }}
        />
        <RangePicker
          ref={rpRef}
          id="rp-id"
          data-testid="rp-styled"
          className="rp-custom"
          style={{ marginTop: '8px' }}
          sx={{ maxWidth: '460px' }}
        />
        <CalendarPanel
          ref={calRef}
          id="cal-id"
          data-testid="cal-styled"
          className="cal-custom"
          style={{ maxWidth: '500px' }}
          sx={{ borderRadius: '16px' }}
        />
      </>,
    );

    const dp = screen.getByTestId('dp-styled');
    expect(dpRef.current).toBe(dp);
    expect(dp.id).toBe('dp-id');
    expect(dp.classList.contains('dp-custom')).toBe(true);
    expect(dp.style.marginTop).toBe('6px');
    expect(window.getComputedStyle(dp).maxWidth).toBe('320px');

    const rp = screen.getByTestId('rp-styled');
    expect(rpRef.current).toBe(rp);
    expect(rp.id).toBe('rp-id');
    expect(rp.classList.contains('rp-custom')).toBe(true);
    expect(rp.style.marginTop).toBe('8px');
    expect(window.getComputedStyle(rp).maxWidth).toBe('460px');

    const cal = screen.getByTestId('cal-styled');
    expect(calRef.current).toBe(cal);
    expect(cal.id).toBe('cal-id');
    expect(cal.classList.contains('cal-custom')).toBe(true);
    expect(cal.style.maxWidth).toBe('500px');
    expect(cal.style.getPropertyValue('--cal-primary')).not.toBe('');
    expect(window.getComputedStyle(cal).borderRadius).toBe('16px');
  });

  it('Phase 5: supports DatePicker showTime + disabledTime + presets + needConfirm and RangePicker reversed manual input normalization', () => {
    const onChange = vi.fn();
    const onOk = vi.fn();
    const initial = new Date(2026, 4, 10, 9, 30, 0);

    renderWithTheme(
      <DatePicker
        defaultValue={initial}
        showTime
        disabledTime={() => ({ disabledHours: () => [23] })}
        presets={[{ label: '固定目标日', value: new Date(2026, 4, 15, 14, 0, 0) }]}
        onChange={onChange}
        onOk={onOk}
      />,
    );

    const input = screen.getByPlaceholderText('请选择日期');
    fireEvent.click(input);

    // Click preset in needConfirm mode -> updates draft without committing yet
    fireEvent.click(screen.getByText('固定目标日'));
    expect(onChange).not.toHaveBeenCalled();

    // Disabled hour (23) must be disabled
    const disabledHourBtn = document.querySelector<HTMLButtonElement>(
      '[data-time-col="时"][data-time-val="23"]',
    )!;
    expect(disabledHourBtn.disabled).toBe(true);

    // Pick hour 16 and minute 45, then confirm
    const hour16 = document.querySelector<HTMLButtonElement>(
      '[data-time-col="时"][data-time-val="16"]',
    )!;
    const min45 = document.querySelector<HTMLButtonElement>(
      '[data-time-col="分"][data-time-val="45"]',
    )!;
    fireEvent.click(hour16);
    fireEvent.click(min45);
    fireEvent.click(screen.getByRole('button', { name: '确定' }));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onOk).toHaveBeenCalledTimes(1);
    const committed: Date = onChange.mock.calls[0][0];
    expect(committed.getFullYear()).toBe(2026);
    expect(committed.getMonth()).toBe(4);
    expect(committed.getDate()).toBe(15);
    expect(committed.getHours()).toBe(16);
    expect(committed.getMinutes()).toBe(45);

    // RangePicker manual reversed input normalizes [end, start] -> [start, end]
    const onRangeChange = vi.fn();
    renderWithTheme(<RangePicker onChange={onRangeChange} />);
    const startInput = screen.getByLabelText('开始日期');
    const endInput = screen.getByLabelText('结束日期');

    fireEvent.change(startInput, { target: { value: '2026-06-20' } });
    fireEvent.keyDown(startInput, { key: 'Enter' });
    fireEvent.change(endInput, { target: { value: '2026-06-05' } });
    fireEvent.keyDown(endInput, { key: 'Enter' });

    expect(onRangeChange).toHaveBeenCalled();
    const lastRangeCall = onRangeChange.mock.calls[onRangeChange.mock.calls.length - 1];
    expect(lastRangeCall[1]).toEqual(['2026-06-05', '2026-06-20']);
  });

  it('Phase 5: navigating months and hovering calendar cells across DatePicker and CalendarPanel injects zero new <style> tags', () => {
    renderWithTheme(
      <>
        <DatePicker defaultValue={new Date(2026, 4, 12)} />
        <CalendarPanel defaultValue={new Date(2026, 4, 12)} />
      </>,
    );

    const input = screen.getByPlaceholderText('请选择日期');
    fireEvent.click(input);

    // Warm up popup & hover state
    const nextMonthBtn = screen.getByLabelText('下一月');
    fireEvent.click(nextMonthBtn);
    const firstDayCells = Array.from(
      document.querySelectorAll<HTMLButtonElement>('.dp-cell'),
    );
    if (firstDayCells[0]) {
      fireEvent.mouseEnter(firstDayCells[0]);
      fireEvent.mouseLeave(firstDayCells[0]);
    }

    const stylesAfterWarmup = document.head.querySelectorAll('style').length;

    // Rapidly navigate 6 months & hover 15 day cells
    for (let i = 0; i < 6; i += 1) {
      fireEvent.click(nextMonthBtn);
    }
    const dayCells = Array.from(
      document.querySelectorAll<HTMLButtonElement>('.dp-cell'),
    ).slice(0, 15);
    for (const cell of dayCells) {
      fireEvent.mouseEnter(cell);
      fireEvent.mouseLeave(cell);
    }

    // Also click multiple cells inside CalendarPanel
    const calCells = Array.from(
      document.querySelectorAll<HTMLButtonElement>('.cal-cell'),
    ).slice(0, 8);
    for (const cell of calCells) {
      fireEvent.click(cell);
    }

    expect(document.head.querySelectorAll('style').length).toBe(
      stylesAfterWarmup,
    );
  });
});
