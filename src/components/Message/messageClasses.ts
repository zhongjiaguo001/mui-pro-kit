export const messageClasses = {
  root: 'MuiProMessage-root',
  notice: 'MuiProMessage-notice',
  icon: 'MuiProMessage-icon',
  content: 'MuiProMessage-content',
  closeButton: 'MuiProMessage-closeButton',
} as const;

export type MessageClasses = typeof messageClasses;
export type MessageClassKey = keyof MessageClasses;
