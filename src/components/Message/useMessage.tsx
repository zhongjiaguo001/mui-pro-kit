import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  MessageStore,
  normalizeTypeOpenArgs,
} from './core/messageStore';
import { MessageContainer } from './MessageContainer';
import type {
  ArgsProps,
  ConfigOptions,
  JointContent,
  MessageInstance,
  MessageType,
  NoticeType,
} from './types';

export function createMessageApi(store: MessageStore): MessageInstance {
  const openType =
    (type: NoticeType) =>
    (
      content: JointContent,
      duration?: number | VoidFunction,
      onClose?: VoidFunction,
    ): MessageType =>
      store.open(normalizeTypeOpenArgs(type, content, duration, onClose));

  return {
    info: openType('info'),
    success: openType('success'),
    error: openType('error'),
    warning: openType('warning'),
    loading: openType('loading'),
    open: (args: ArgsProps) => store.open(args),
    destroy: (key?: React.Key) => store.destroy(key as string | number | undefined),
  };
}

/**
 * Ant Design v5 `message.useMessage(config?)` hook implemented with Material UI.
 * Returns `[messageApi, contextHolder]`. Render `contextHolder` inside your MUI
 * `<ThemeProvider>` tree so all notices automatically inherit Light/Dark & primary tokens.
 */
export function useMessage(
  config?: ConfigOptions,
): readonly [MessageInstance, React.ReactElement] {
  const holderId = useId();
  const getContainerRef = useRef(config?.getContainer);
  const hasGetContainer = Boolean(config?.getContainer);

  const stableGetContainer = useCallback(
    () =>
      getContainerRef.current?.() ??
      (typeof document !== 'undefined'
        ? document.body
        : (null as unknown as HTMLElement)),
    [],
  );

  const [store] = useState(
    () =>
      new MessageStore(
        config
          ? {
              ...config,
              getContainer: config.getContainer
                ? stableGetContainer
                : undefined,
            }
          : undefined,
      ),
  );

  useEffect(() => {
    getContainerRef.current = config?.getContainer;
  });

  const hasConfig = Boolean(config);
  const top = config?.top;
  const duration = config?.duration;
  const maxCount = config?.maxCount;
  const rtl = config?.rtl;
  const prefixCls = config?.prefixCls;
  const pauseOnHover = config?.pauseOnHover;

  useEffect(() => {
    if (!hasConfig) return;
    store.setConfig({
      top,
      duration,
      maxCount,
      rtl,
      prefixCls,
      pauseOnHover,
      getContainer: hasGetContainer ? stableGetContainer : undefined,
    });
  }, [
    duration,
    hasConfig,
    hasGetContainer,
    maxCount,
    pauseOnHover,
    prefixCls,
    rtl,
    stableGetContainer,
    store,
    top,
  ]);

  useEffect(() => {
    store.setDisposed(false);
    return () => {
      store.dispose();
    };
  }, [store]);

  const api = useMemo(() => createMessageApi(store), [store]);
  const contextHolder = useMemo(
    () => (
      <MessageContainer
        key={`mui-message-holder-${holderId}`}
        store={store}
      />
    ),
    [holderId, store],
  );

  return [api, contextHolder] as const;
}
