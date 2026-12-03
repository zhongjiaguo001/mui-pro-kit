import React, { useCallback, useSyncExternalStore } from 'react';
import Portal from '@mui/material/Portal';
import { styled, useThemeProps, type SxProps, type Theme } from '@mui/material/styles';
import type { MessageStore } from './core/messageStore';
import { messageClasses } from './messageClasses';
import { MessageNotice } from './MessageNotice';

export interface MessageContainerProps {
  store: MessageStore;
  top?: number | string;
  className?: string;
  style?: React.CSSProperties;
  sx?: SxProps<Theme>;
}

const MessageStackRoot = styled('div', {
  name: 'MuiProMessage',
  slot: 'Root',
  shouldForwardProp: (prop) =>
    prop !== 'isScoped' &&
    prop !== 'ownerState' &&
    prop !== 'theme' &&
    prop !== 'sx' &&
    prop !== 'as',
  overridesResolver: (_props, styles) =>
    [
      styles.notice && { [`& .${messageClasses.notice}`]: styles.notice },
      styles.icon && { [`& .${messageClasses.icon}`]: styles.icon },
      styles.content && { [`& .${messageClasses.content}`]: styles.content },
      styles.closeButton && {
        [`& .${messageClasses.closeButton}`]: styles.closeButton,
      },
      styles.root,
    ].filter(Boolean),
})<{ isScoped: boolean }>(({ theme, isScoped }) => ({
  position: isScoped ? 'absolute' : 'fixed',
  left: 0,
  right: 0,
  zIndex: isScoped ? 30 : theme.zIndex.snackbar + 200,
  pointerEvents: 'none',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  paddingLeft: theme.spacing(2),
  paddingRight: theme.spacing(2),
  boxSizing: 'border-box',
}));

/**
 * Portal-mounted floating stack container for MUI Message notices.
 * Renders nothing when the queue is empty to keep DOM overhead at zero.
 */
export const MessageContainer: React.FC<MessageContainerProps> = (inProps) => {
  const { store, top, className, style, sx } = useThemeProps({
    props: inProps,
    name: 'MuiProMessage',
  });
  const subscribe = useCallback(
    (onStoreChange: () => void) => store.subscribe(onStoreChange),
    [store],
  );
  const getSnapshot = useCallback(() => store.getSnapshot(), [store]);

  const records = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const config = store.getConfig();

  const handleClose = useCallback((key: string) => store.close(key), [store]);
  const handlePause = useCallback((key: string) => store.pause(key), [store]);
  const handleResume = useCallback((key: string) => store.resume(key), [store]);

  if (records.length === 0) {
    return null;
  }

  const customContainer = config.getContainer?.() ?? undefined;
  const isScoped = Boolean(
    customContainer &&
      typeof document !== 'undefined' &&
      customContainer !== document.body,
  );
  const resolvedTop = top ?? config.top;
  const topCss =
    typeof resolvedTop === 'number' ? `${resolvedTop}px` : resolvedTop;

  return (
    <Portal container={customContainer}>
      <MessageStackRoot
        isScoped={isScoped}
        data-testid={`${config.prefixCls}-container`}
        data-message-scoped={isScoped ? 'true' : 'false'}
        className={[
          messageClasses.root,
          config.prefixCls,
          config.rtl ? `${config.prefixCls}-rtl` : '',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        style={{ top: topCss, ...style }}
        sx={sx}
      >
        {records.map((record) => (
          <MessageNotice
            key={record.key}
            record={record}
            prefixCls={config.prefixCls}
            rtl={config.rtl}
            onClose={handleClose}
            onPause={handlePause}
            onResume={handleResume}
          />
        ))}
      </MessageStackRoot>
    </Portal>
  );
};
