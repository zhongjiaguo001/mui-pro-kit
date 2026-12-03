export const datePickerClasses = {
  root: 'MuiProDatePicker-root',
  trigger: 'MuiProDatePicker-trigger',
} as const;

export const rangePickerClasses = {
  root: 'MuiProRangePicker-root',
  trigger: 'MuiProRangePicker-trigger',
} as const;

export const calendarPanelClasses = {
  root: 'MuiProCalendarPanel-root',
  header: 'MuiProCalendarPanel-header',
  cell: 'MuiProCalendarPanel-cell',
} as const;

export type DatePickerClasses = typeof datePickerClasses;
export type DatePickerClassKey = keyof DatePickerClasses;

export type RangePickerClasses = typeof rangePickerClasses;
export type RangePickerClassKey = keyof RangePickerClasses;

export type CalendarPanelClasses = typeof calendarPanelClasses;
export type CalendarPanelClassKey = keyof CalendarPanelClasses;
