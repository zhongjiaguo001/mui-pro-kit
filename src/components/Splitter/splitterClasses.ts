export const splitterClasses = {
  root: 'MuiProSplitter-root',
  horizontal: 'MuiProSplitter-horizontal',
  vertical: 'MuiProSplitter-vertical',
  panel: 'MuiProSplitter-panel',
  bar: 'MuiProSplitter-bar',
} as const;

export type SplitterClasses = typeof splitterClasses;
export type SplitterClassKey = keyof SplitterClasses;
