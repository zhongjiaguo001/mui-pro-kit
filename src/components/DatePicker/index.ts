import React from 'react';
import { DatePicker as BaseDatePicker } from './DatePicker';
import { RangePicker } from './RangePicker';
import { CalendarPanel } from './CalendarPanel';
import type { AntMuiDatePickerProps } from './types';

type DatePickerCompound = React.ForwardRefExoticComponent<
  AntMuiDatePickerProps & React.RefAttributes<HTMLDivElement>
> & {
  RangePicker: typeof RangePicker;
};

const DatePickerEntry = React.forwardRef<HTMLDivElement, AntMuiDatePickerProps>(
  function DatePicker(props, ref) {
    return React.createElement(BaseDatePicker, { ...props, ref });
  },
);
DatePickerEntry.displayName = 'DatePicker';

export const DatePicker: DatePickerCompound = /*#__PURE__*/ Object.assign(
  DatePickerEntry,
  { RangePicker },
);

export { RangePicker, CalendarPanel };
export {
  datePickerClasses,
  rangePickerClasses,
  calendarPanelClasses,
  type DatePickerClasses,
  type DatePickerClassKey,
  type RangePickerClasses,
  type RangePickerClassKey,
  type CalendarPanelClasses,
  type CalendarPanelClassKey,
} from './datePickerClasses';
export {
  addDays,
  addMonths,
  addYears,
  buildDecadeGrid,
  buildMonthGrid,
  compareByUnit,
  formatDateValue,
  getDefaultFormat,
  getHoverRangeBounds,
  getISOWeekInfo,
  getQuarter,
  getRangeSpanDays,
  isDateDisabled,
  isDateStrictlyInRange,
  isSameDay,
  isSameUnit,
  moveFocusedDate,
  normalizeRange,
  parseDateInput,
  startOfDay,
  toDateKey,
  toggleMultiDateSelection,
} from './core/dateCore';

export type {
  AntMuiCalendarProps,
  AntMuiDatePickerProps,
  AntMuiRangePickerProps,
  DateCellRender,
  DateCellRenderInfo,
  DatePreset,
  DateRangeValue,
  DisabledTimeConfig,
  PickerMode,
  PickerSize,
  PickerStatus,
  PickerVariant,
  ShowTimeConfig,
  ShowTimeOptions,
} from './types';
