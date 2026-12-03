export const navMenuClasses = {
  root: 'MuiProNavMenu-root',
  horizontal: 'MuiProNavMenu-horizontal',
  vertical: 'MuiProNavMenu-vertical',
  inline: 'MuiProNavMenu-inline',
  collapsed: 'MuiProNavMenu-collapsed',
  list: 'MuiProNavMenu-list',
  item: 'MuiProNavMenu-item',
} as const;

export type NavMenuClasses = typeof navMenuClasses;
export type NavMenuClassKey = keyof NavMenuClasses;
