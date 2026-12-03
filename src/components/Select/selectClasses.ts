export const selectClasses = {
  root: 'MuiProSelect-root',
  focused: 'Mui-focused',
  disabled: 'Mui-disabled',
  open: 'MuiProSelect-open',
  multiple: 'MuiProSelect-multiple',
} as const;

export type SelectClasses = typeof selectClasses;
export type SelectClassKey = keyof SelectClasses;
