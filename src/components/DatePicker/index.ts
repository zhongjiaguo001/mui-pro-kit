import React from 'react';
import { DatePicker as BaseDatePicker } from './DatePicker';
import { RangePicker } from './RangePicker';
import { CalendarPanel } from './CalendarPanel';
import type { AntMuiDatePickerProps } from './types';

type DatePickerCompound = React.FC<AntMuiDatePickerProps> & {
  RangePicker: typeof RangePicker;
};

const DatePickerEntry: React.FC<AntMuiDatePickerProps> = (props) =>
  React.createElement(BaseDatePicker, props);
DatePickerEntry.displayName = 'DatePicker';

export const DatePicker: DatePickerCompound = /*#__PURE__*/ Object.assign(
  DatePickerEntry,
  { RangePicker },
);

export { RangePicker, CalendarPanel };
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
