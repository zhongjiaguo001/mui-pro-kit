export const treeClasses = {
  root: 'MuiProTree-root',
  empty: 'MuiProTree-empty',
  node: 'MuiProTree-node',
} as const;

export type TreeClasses = typeof treeClasses;
export type TreeClassKey = keyof TreeClasses;
