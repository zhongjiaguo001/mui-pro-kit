import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  GridDataSource,
  GridDataSourceCache,
  GridFilterModel,
  GridPaginationModel,
  GridRowId,
  GridSortModel,
  GridValidRowModel,
} from '../types';
import {
  buildLazyHydratedSnapshot,
  collectCompletedChunkIds,
  computeMissingChunkRanges,
  isChunkSpanOutsideViewport,
  mergeLazyRowsIntoMap,
} from './lazyViewportEngine';
import { useLatest, useStableValue } from './reactHooks';
import { createDataSourceCache } from './serverDataEngine';
import {
  buildServerTreeVisibleRows,
  type ServerTreeDisplayRow,
} from './serverTreeEngine';
import { areFilterModelsEqual, areSortModelsEqual } from './stateEquality';

const EMPTY_ROWS: never[] = [];

function isAbortLikeError(err: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  if (err instanceof Error && err.name === 'AbortError') return true;
  if (
    typeof err === 'object' &&
    err !== null &&
    (err as { name?: unknown }).name === 'AbortError'
  ) {
    return true;
  }
  return false;
}

export interface LazyChunkControllerEntry {
  controller: AbortController;
  chunkStart: number;
  chunkEnd: number;
  chunkIds: number[];
}

export interface UseGridDataSourceStateOptions<R extends GridValidRowModel> {
  dataSource?: GridDataSource<R>;
  dataSourceCache?: GridDataSourceCache<R> | null;
  lazyLoading: boolean;
  pivotMode: boolean;
  treeData?: boolean;
  effectiveGetRowId?: (row: R) => GridRowId;
}

export interface GridDataSourceState<R extends GridValidRowModel> {
  activeDataSourceCache: GridDataSourceCache<R> | null;
  hasDataSource: boolean;
  isServerTreeMode: boolean;
  isViewportLazy: boolean;
  dsRows: R[];
  setDsRows: React.Dispatch<React.SetStateAction<R[]>>;
  dsRowCount: number;
  setDsRowCount: React.Dispatch<React.SetStateAction<number>>;
  dsLoading: boolean;
  setDsLoading: React.Dispatch<React.SetStateAction<boolean>>;
  dsError: string | null;
  setDsError: React.Dispatch<React.SetStateAction<string | null>>;
  dsRetryTick: number;
  setDsRetryTick: React.Dispatch<React.SetStateAction<number>>;
  dsRequestSeqRef: React.MutableRefObject<number>;
  lazyRowMap: Map<number, R>;
  setLazyRowMap: React.Dispatch<React.SetStateAction<Map<number, R>>>;
  lazyTotalCount: number;
  setLazyTotalCount: React.Dispatch<React.SetStateAction<number>>;
  lazyInitialLoading: boolean;
  setLazyInitialLoading: React.Dispatch<React.SetStateAction<boolean>>;
  lazyInFlightChunksRef: React.MutableRefObject<Set<number>>;
  lazyLoadedChunksRef: React.MutableRefObject<Set<number>>;
  lazyChunkControllersRef: React.MutableRefObject<
    Map<string, LazyChunkControllerEntry>
  >;
  lazyQueryEpochRef: React.MutableRefObject<number>;
  lazyHydratedRows: R[];
  lazyHydratedIndices: number[] | undefined;
  lazyAbsIndexByRow: Map<R, number> | undefined;
  serverTreeChildrenMap: Record<string, R[]>;
  setServerTreeChildrenMap: React.Dispatch<
    React.SetStateAction<Record<string, R[]>>
  >;
  serverTreeExpandedMap: Record<string, boolean>;
  setServerTreeExpandedMap: React.Dispatch<
    React.SetStateAction<Record<string, boolean>>
  >;
  serverTreeLoadingMap: Record<string, boolean>;
  setServerTreeLoadingMap: React.Dispatch<
    React.SetStateAction<Record<string, boolean>>
  >;
  serverTreeVisibleRows: ServerTreeDisplayRow<R>[];
  serverTreeMetaById: Map<string, ServerTreeDisplayRow<R>>;
}

/**
 * Phase 1 (pre-table): Owns DataSource cache, server rows/loading/error state,
 * server-side tree branch caches, and viewport-lazy sparse row storage.
 */
export function useGridDataSourceState<R extends GridValidRowModel>({
  dataSource,
  dataSourceCache,
  lazyLoading,
  pivotMode,
  treeData,
  effectiveGetRowId,
}: UseGridDataSourceStateOptions<R>): GridDataSourceState<R> {
  const defaultDataSourceCacheInitRef = useRef<ReturnType<
    typeof createDataSourceCache<R>
  > | null>(null);
  if (
    defaultDataSourceCacheInitRef.current === null &&
    dataSourceCache === undefined
  ) {
    defaultDataSourceCacheInitRef.current = createDataSourceCache<R>();
  }
  const activeDataSourceCache =
    dataSourceCache === null
      ? null
      : (dataSourceCache ?? defaultDataSourceCacheInitRef.current);

  const [dsRows, setDsRows] = useState<R[]>([]);
  const [dsRowCount, setDsRowCount] = useState<number>(0);
  const [dsLoading, setDsLoading] = useState<boolean>(false);
  const [dsError, setDsError] = useState<string | null>(null);
  const [dsRetryTick, setDsRetryTick] = useState<number>(0);
  const dsRequestSeqRef = useRef<number>(0);

  const hasDataSource = Boolean(dataSource && !pivotMode);
  const isServerTreeMode = Boolean(
    hasDataSource &&
      treeData &&
      !lazyLoading &&
      dataSource?.getGroupKey &&
      dataSource?.getChildrenCount,
  );
  const isViewportLazy = Boolean(
    lazyLoading && hasDataSource && !pivotMode && !isServerTreeMode,
  );

  const [lazyRowMap, setLazyRowMap] = useState<Map<number, R>>(() => new Map());
  const [lazyTotalCount, setLazyTotalCount] = useState<number>(0);
  const [lazyInitialLoading, setLazyInitialLoading] = useState<boolean>(false);

  const lazyInFlightChunksInitRef = useRef<Set<number> | null>(null);
  if (lazyInFlightChunksInitRef.current === null) {
    lazyInFlightChunksInitRef.current = new Set<number>();
  }
  const lazyInFlightChunksRef =
    lazyInFlightChunksInitRef as React.MutableRefObject<Set<number>>;

  const lazyLoadedChunksInitRef = useRef<Set<number> | null>(null);
  if (lazyLoadedChunksInitRef.current === null) {
    lazyLoadedChunksInitRef.current = new Set<number>();
  }
  const lazyLoadedChunksRef =
    lazyLoadedChunksInitRef as React.MutableRefObject<Set<number>>;

  const lazyChunkControllersInitRef = useRef<Map<
    string,
    LazyChunkControllerEntry
  > | null>(null);
  if (lazyChunkControllersInitRef.current === null) {
    lazyChunkControllersInitRef.current = new Map();
  }
  const lazyChunkControllersRef =
    lazyChunkControllersInitRef as React.MutableRefObject<
      Map<string, LazyChunkControllerEntry>
    >;

  const lazyQueryEpochRef = useRef<number>(0);
  const lazyHydratedSnapshot = useMemo(
    () => (isViewportLazy ? buildLazyHydratedSnapshot(lazyRowMap) : null),
    [isViewportLazy, lazyRowMap],
  );
  const lazyHydratedRows = (lazyHydratedSnapshot?.rows ?? EMPTY_ROWS) as R[];
  const lazyHydratedIndices = lazyHydratedSnapshot?.absIndices;
  const lazyAbsIndexByRow = lazyHydratedSnapshot?.absIndexByRow;

  const [serverTreeChildrenMap, setServerTreeChildrenMap] = useState<
    Record<string, R[]>
  >({});
  const [serverTreeExpandedMap, setServerTreeExpandedMap] = useState<
    Record<string, boolean>
  >({});
  const [serverTreeLoadingMap, setServerTreeLoadingMap] = useState<
    Record<string, boolean>
  >({});

  const dataSourceGetGroupKey = dataSource?.getGroupKey;
  const dataSourceGetChildrenCount = dataSource?.getChildrenCount;
  const serverTreeVisibleRows = useMemo<ServerTreeDisplayRow<R>[]>(() => {
    if (
      !isServerTreeMode ||
      !dataSourceGetGroupKey ||
      !dataSourceGetChildrenCount
    ) {
      return [];
    }
    return buildServerTreeVisibleRows({
      rootRows: dsRows,
      childrenByPathKey: serverTreeChildrenMap,
      expandedPathKeys: serverTreeExpandedMap,
      loadingPathKeys: serverTreeLoadingMap,
      getGroupKey: dataSourceGetGroupKey,
      getChildrenCount: dataSourceGetChildrenCount,
      getRowId: effectiveGetRowId,
    });
  }, [
    dataSourceGetChildrenCount,
    dataSourceGetGroupKey,
    dsRows,
    effectiveGetRowId,
    isServerTreeMode,
    serverTreeChildrenMap,
    serverTreeExpandedMap,
    serverTreeLoadingMap,
  ]);

  const serverTreeMetaById = useMemo(() => {
    const map = new Map<string, ServerTreeDisplayRow<R>>();
    for (const item of serverTreeVisibleRows) {
      map.set(String(item.id), item);
    }
    return map;
  }, [serverTreeVisibleRows]);

  return {
    activeDataSourceCache,
    hasDataSource,
    isServerTreeMode,
    isViewportLazy,
    dsRows,
    setDsRows,
    dsRowCount,
    setDsRowCount,
    dsLoading,
    setDsLoading,
    dsError,
    setDsError,
    dsRetryTick,
    setDsRetryTick,
    dsRequestSeqRef,
    lazyRowMap,
    setLazyRowMap,
    lazyTotalCount,
    setLazyTotalCount,
    lazyInitialLoading,
    setLazyInitialLoading,
    lazyInFlightChunksRef,
    lazyLoadedChunksRef,
    lazyChunkControllersRef,
    lazyQueryEpochRef,
    lazyHydratedRows,
    lazyHydratedIndices,
    lazyAbsIndexByRow,
    serverTreeChildrenMap,
    setServerTreeChildrenMap,
    serverTreeExpandedMap,
    setServerTreeExpandedMap,
    serverTreeLoadingMap,
    setServerTreeLoadingMap,
    serverTreeVisibleRows,
    serverTreeMetaById,
  };
}

export interface UseGridDataSourceEffectsOptions<R extends GridValidRowModel> {
  state: GridDataSourceState<R>;
  dataSource?: GridDataSource<R>;
  effectivePagination: boolean;
  paginationModel: GridPaginationModel;
  sortModel: GridSortModel;
  filterModel: GridFilterModel;
  lazyLoadingChunkSize: number;
  onDataSourceErrorRef: React.MutableRefObject<
    ((error: unknown) => void) | undefined
  >;
}

export interface UseGridDataSourceEffectsResult<R extends GridValidRowModel> {
  stableSortModel: GridSortModel;
  stableFilterModel: GridFilterModel;
  dataSourceGetRowsRef: React.MutableRefObject<
    GridDataSource<R>['getRows'] | undefined
  >;
  handleToggleServerTreeNode: (node: ServerTreeDisplayRow<R>) => Promise<void>;
}

/**
 * Phase 2 (post-table): Drives server DataSource queries, LRU caching, AbortController
 * cancellation, lazy server-tree expansion, and initial viewport-lazy chunk hydration.
 */
export function useGridDataSourceEffects<R extends GridValidRowModel>({
  state,
  dataSource,
  effectivePagination,
  paginationModel,
  sortModel,
  filterModel,
  lazyLoadingChunkSize,
  onDataSourceErrorRef,
}: UseGridDataSourceEffectsOptions<R>): UseGridDataSourceEffectsResult<R> {
  const {
    activeDataSourceCache,
    hasDataSource,
    isServerTreeMode,
    isViewportLazy,
    setDsRows,
    setDsRowCount,
    setDsLoading,
    setDsError,
    dsRetryTick,
    dsRequestSeqRef,
    setLazyRowMap,
    setLazyTotalCount,
    setLazyInitialLoading,
    lazyInFlightChunksRef,
    lazyLoadedChunksRef,
    lazyChunkControllersRef,
    lazyQueryEpochRef,
    serverTreeChildrenMap,
    setServerTreeChildrenMap,
    serverTreeExpandedMap,
    setServerTreeExpandedMap,
    setServerTreeLoadingMap,
  } = state;

  const stableSortModel = useStableValue(sortModel, areSortModelsEqual);
  const stableFilterModel = useStableValue(filterModel, areFilterModelsEqual);
  const dataSourceGetRows = dataSource?.getRows;
  const dataSourceGetRowsRef = useLatest(dataSourceGetRows);

  const serverTreeEpochRef = useRef(0);
  const serverTreeInFlightRef = useRef<Set<string> | null>(null);
  if (serverTreeInFlightRef.current === null) {
    serverTreeInFlightRef.current = new Set<string>();
  }
  const serverTreeControllersInitRef = useRef<Map<string, AbortController> | null>(
    null,
  );
  if (serverTreeControllersInitRef.current === null) {
    serverTreeControllersInitRef.current = new Map<string, AbortController>();
  }
  const serverTreeControllersRef =
    serverTreeControllersInitRef as React.MutableRefObject<
      Map<string, AbortController>
    >;

  const abortAllServerTreeRequests = useCallback(() => {
    for (const controller of serverTreeControllersRef.current.values()) {
      controller.abort();
    }
    serverTreeControllersRef.current.clear();
  }, [serverTreeControllersRef]);

  const abortAllLazyChunkRequests = useCallback(() => {
    for (const entry of lazyChunkControllersRef.current.values()) {
      entry.controller.abort();
    }
    lazyChunkControllersRef.current.clear();
  }, [lazyChunkControllersRef]);

  // Trigger DataSource fetch whenever server pagination, sorting, filter model, or server-tree mode changes
  useEffect(() => {
    if (!hasDataSource || !dataSourceGetRows || isViewportLazy) {
      if (!isViewportLazy) {
        setDsError(null);
      }
      return;
    }
    if (isServerTreeMode) {
      serverTreeEpochRef.current += 1;
      abortAllServerTreeRequests();
      serverTreeInFlightRef.current?.clear();
      setServerTreeChildrenMap({});
      setServerTreeExpandedMap({});
      setServerTreeLoadingMap({});
    }
    const baseQueryParams = {
      paginationModel:
        effectivePagination && !isServerTreeMode
          ? {
              page: paginationModel.page,
              pageSize: paginationModel.pageSize,
            }
          : undefined,
      sortModel: stableSortModel,
      filterModel: stableFilterModel,
      groupKeys: isServerTreeMode ? [] : undefined,
    };

    const cached = activeDataSourceCache?.get(baseQueryParams);
    if (cached) {
      setDsRows(cached.rows);
      setDsRowCount(cached.rowCount ?? cached.rows.length);
      setDsError(null);
      setDsLoading(false);
      return;
    }

    const controller =
      typeof AbortController !== 'undefined' ? new AbortController() : null;
    const reqId = ++dsRequestSeqRef.current;
    setDsLoading(true);
    setDsError(null);

    Promise.resolve(
      dataSourceGetRows({
        ...baseQueryParams,
        signal: controller?.signal,
      }),
    )
      .then((res) => {
        if (dsRequestSeqRef.current !== reqId || controller?.signal.aborted) {
          return;
        }
        const resolvedRows = res.rows ?? [];
        const resolvedCount =
          typeof res.rowCount === 'number' ? res.rowCount : resolvedRows.length;
        activeDataSourceCache?.set(baseQueryParams, {
          rows: resolvedRows,
          rowCount: resolvedCount,
        });
        setDsRows(resolvedRows);
        setDsRowCount(resolvedCount);
        setDsLoading(false);
      })
      .catch((err) => {
        if (
          dsRequestSeqRef.current !== reqId ||
          isAbortLikeError(err, controller?.signal)
        ) {
          return;
        }
        setDsError(err instanceof Error ? err.message : '服务端数据加载失败');
        setDsLoading(false);
        onDataSourceErrorRef.current?.(err);
      });

    return () => {
      dsRequestSeqRef.current += 1;
      controller?.abort();
      if (isServerTreeMode) {
        serverTreeEpochRef.current += 1;
        abortAllServerTreeRequests();
        serverTreeInFlightRef.current?.clear();
      }
    };
  }, [
    abortAllServerTreeRequests,
    activeDataSourceCache,
    dataSourceGetRows,
    dsRequestSeqRef,
    dsRetryTick,
    effectivePagination,
    hasDataSource,
    isServerTreeMode,
    isViewportLazy,
    onDataSourceErrorRef,
    paginationModel.page,
    paginationModel.pageSize,
    setDsError,
    setDsLoading,
    setDsRowCount,
    setDsRows,
    setServerTreeChildrenMap,
    setServerTreeExpandedMap,
    setServerTreeLoadingMap,
    stableFilterModel,
    stableSortModel,
  ]);

  // Lazy-fetch children when user expands a Server-Side Tree Data branch node
  const handleToggleServerTreeNode = useCallback(
    async (node: ServerTreeDisplayRow<R>) => {
      if (!isServerTreeMode || !dataSourceGetRows || !node.hasChildren) return;
      const { pathKey, groupKeys } = node;
      const inFlight = serverTreeInFlightRef.current!;
      if (serverTreeExpandedMap[pathKey]) {
        const activeController = serverTreeControllersRef.current.get(pathKey);
        if (activeController) {
          activeController.abort();
          serverTreeControllersRef.current.delete(pathKey);
          inFlight.delete(pathKey);
          setServerTreeLoadingMap((prev) => ({ ...prev, [pathKey]: false }));
        }
        setServerTreeExpandedMap((prev) => ({ ...prev, [pathKey]: false }));
        return;
      }

      setServerTreeExpandedMap((prev) => ({ ...prev, [pathKey]: true }));
      if (serverTreeChildrenMap[pathKey]) {
        return;
      }

      if (inFlight.has(pathKey)) {
        return;
      }

      const baseQueryParams = {
        groupKeys,
        sortModel: stableSortModel,
        filterModel: stableFilterModel,
      };
      const cached = activeDataSourceCache?.get(baseQueryParams);
      if (cached) {
        setServerTreeChildrenMap((prev) => ({
          ...prev,
          [pathKey]: cached.rows ?? [],
        }));
        return;
      }

      const epoch = serverTreeEpochRef.current;
      const controller =
        typeof AbortController !== 'undefined' ? new AbortController() : null;
      if (controller) {
        serverTreeControllersRef.current.set(pathKey, controller);
      }
      inFlight.add(pathKey);
      setServerTreeLoadingMap((prev) => ({ ...prev, [pathKey]: true }));
      try {
        const res = await dataSourceGetRows({
          ...baseQueryParams,
          signal: controller?.signal,
        });
        if (serverTreeEpochRef.current !== epoch || controller?.signal.aborted) {
          return;
        }
        const childRows = res.rows ?? [];
        activeDataSourceCache?.set(baseQueryParams, {
          rows: childRows,
          rowCount: res.rowCount ?? childRows.length,
        });
        setServerTreeChildrenMap((prev) => ({
          ...prev,
          [pathKey]: childRows,
        }));
      } catch (err) {
        if (
          serverTreeEpochRef.current !== epoch ||
          isAbortLikeError(err, controller?.signal)
        ) {
          return;
        }
        setServerTreeExpandedMap((prev) => ({ ...prev, [pathKey]: false }));
        onDataSourceErrorRef.current?.(err);
      } finally {
        if (serverTreeControllersRef.current.get(pathKey) === controller) {
          serverTreeControllersRef.current.delete(pathKey);
        }
        if (serverTreeEpochRef.current === epoch) {
          inFlight.delete(pathKey);
          setServerTreeLoadingMap((prev) => ({ ...prev, [pathKey]: false }));
        }
      }
    },
    [
      activeDataSourceCache,
      dataSourceGetRows,
      isServerTreeMode,
      onDataSourceErrorRef,
      serverTreeChildrenMap,
      serverTreeControllersRef,
      serverTreeExpandedMap,
      setServerTreeChildrenMap,
      setServerTreeExpandedMap,
      setServerTreeLoadingMap,
      stableFilterModel,
      stableSortModel,
    ],
  );

  // Official MUI X Pro Viewport Chunked Lazy Loading: reset & fetch initial chunk on query change
  useEffect(() => {
    if (!isViewportLazy || !dataSourceGetRows) {
      return;
    }
    const epoch = ++lazyQueryEpochRef.current;
    abortAllLazyChunkRequests();
    lazyInFlightChunksRef.current.clear();
    lazyLoadedChunksRef.current.clear();
    setLazyRowMap(new Map());
    setLazyInitialLoading(true);
    setDsError(null);

    const endIdx = Math.max(0, lazyLoadingChunkSize - 1);
    const controller =
      typeof AbortController !== 'undefined' ? new AbortController() : null;
    lazyInFlightChunksRef.current.add(0);

    Promise.resolve(
      dataSourceGetRows({
        start: 0,
        end: endIdx,
        sortModel: stableSortModel,
        filterModel: stableFilterModel,
        signal: controller?.signal,
      }),
    )
      .then((res) => {
        if (lazyQueryEpochRef.current !== epoch || controller?.signal.aborted) {
          return;
        }
        lazyInFlightChunksRef.current.delete(0);
        const fetched = res.rows ?? [];
        const total =
          typeof res.rowCount === 'number' ? res.rowCount : fetched.length;
        for (const cid of collectCompletedChunkIds({
          rangeStart: 0,
          fetchedLength: fetched.length,
          chunkSize: lazyLoadingChunkSize,
          totalRowCount: total,
        })) {
          lazyLoadedChunksRef.current.add(cid);
        }
        setLazyTotalCount(total);
        setLazyRowMap((prev) => mergeLazyRowsIntoMap(prev, 0, fetched));
        setLazyInitialLoading(false);
      })
      .catch((err) => {
        if (
          lazyQueryEpochRef.current !== epoch ||
          isAbortLikeError(err, controller?.signal)
        ) {
          return;
        }
        lazyInFlightChunksRef.current.delete(0);
        setDsError(err instanceof Error ? err.message : '分片懒加载失败');
        setLazyInitialLoading(false);
        onDataSourceErrorRef.current?.(err);
      });

    return () => {
      lazyQueryEpochRef.current += 1;
      controller?.abort();
      abortAllLazyChunkRequests();
      lazyInFlightChunksRef.current.clear();
      lazyLoadedChunksRef.current.clear();
    };
  }, [
    abortAllLazyChunkRequests,
    dataSourceGetRows,
    dsRetryTick,
    isViewportLazy,
    lazyInFlightChunksRef,
    lazyLoadedChunksRef,
    lazyLoadingChunkSize,
    lazyQueryEpochRef,
    onDataSourceErrorRef,
    setDsError,
    setLazyInitialLoading,
    setLazyRowMap,
    setLazyTotalCount,
    stableFilterModel,
    stableSortModel,
  ]);

  return {
    stableSortModel,
    stableFilterModel,
    dataSourceGetRowsRef,
    handleToggleServerTreeNode,
  };
}

export interface UseGridViewportLazyEffectOptions<R extends GridValidRowModel> {
  state: GridDataSourceState<R>;
  dataSourceGetRowsRef: React.MutableRefObject<
    GridDataSource<R>['getRows'] | undefined
  >;
  lazyLoadingChunkSize: number;
  stableSortModel: GridSortModel;
  stableFilterModel: GridFilterModel;
  virtualWindowStartIndex: number;
  virtualWindowEndIndex: number;
  onDataSourceErrorRef: React.MutableRefObject<
    ((error: unknown) => void) | undefined
  >;
}

/**
 * Phase 3 (post-virtualWindow): Aborts offscreen chunk requests and fetches
 * uncached chunks overlapping the active virtual scroll window.
 */
export function useGridViewportLazyEffect<R extends GridValidRowModel>({
  state,
  dataSourceGetRowsRef,
  lazyLoadingChunkSize,
  stableSortModel,
  stableFilterModel,
  virtualWindowStartIndex,
  virtualWindowEndIndex,
  onDataSourceErrorRef,
}: UseGridViewportLazyEffectOptions<R>): void {
  const {
    isViewportLazy,
    lazyRowMap,
    setLazyRowMap,
    lazyTotalCount,
    setLazyTotalCount,
    lazyInFlightChunksRef,
    lazyLoadedChunksRef,
    lazyChunkControllersRef,
    lazyQueryEpochRef,
  } = state;

  useEffect(() => {
    const getRowsFn = dataSourceGetRowsRef.current;
    if (!isViewportLazy || !getRowsFn || lazyTotalCount <= 0) return;

    const visibleEnd = Math.max(
      virtualWindowStartIndex,
      virtualWindowEndIndex - 1,
    );

    // Abort in-flight lazy chunk requests that have scrolled completely out of the active viewport + buffer
    for (const [reqKey, entry] of lazyChunkControllersRef.current.entries()) {
      if (
        isChunkSpanOutsideViewport({
          chunkStart: entry.chunkStart,
          chunkEnd: entry.chunkEnd,
          viewportStartIndex: virtualWindowStartIndex,
          viewportEndIndex: visibleEnd,
          chunkSize: lazyLoadingChunkSize,
          bufferChunks: 1,
        })
      ) {
        entry.controller.abort();
        lazyChunkControllersRef.current.delete(reqKey);
        for (const cid of entry.chunkIds) {
          lazyInFlightChunksRef.current.delete(cid);
        }
      }
    }

    const { ranges, chunkIds } = computeMissingChunkRanges({
      startIndex: virtualWindowStartIndex,
      endIndex: visibleEnd,
      totalRowCount: lazyTotalCount,
      chunkSize: lazyLoadingChunkSize,
      loadedIndices: lazyRowMap,
      inFlightChunkIds: lazyInFlightChunksRef.current,
      loadedChunkIds: lazyLoadedChunksRef.current,
    });
    if (ranges.length === 0) return;

    const epoch = lazyQueryEpochRef.current;
    for (const cid of chunkIds) {
      lazyInFlightChunksRef.current.add(cid);
    }

    for (const range of ranges) {
      const rangeChunkStart = Math.floor(range.start / lazyLoadingChunkSize);
      const rangeChunkEnd = Math.floor(range.end / lazyLoadingChunkSize);
      const rangeChunkIds: number[] = [];
      for (let c = rangeChunkStart; c <= rangeChunkEnd; c += 1) {
        rangeChunkIds.push(c);
      }
      const reqKey = `${epoch}:${range.start}-${range.end}`;
      const controller =
        typeof AbortController !== 'undefined' ? new AbortController() : null;
      if (controller) {
        lazyChunkControllersRef.current.set(reqKey, {
          controller,
          chunkStart: rangeChunkStart,
          chunkEnd: rangeChunkEnd,
          chunkIds: rangeChunkIds,
        });
      }

      Promise.resolve(
        getRowsFn({
          start: range.start,
          end: range.end,
          sortModel: stableSortModel,
          filterModel: stableFilterModel,
          signal: controller?.signal,
        }),
      )
        .then((res) => {
          lazyChunkControllersRef.current.delete(reqKey);
          if (lazyQueryEpochRef.current !== epoch || controller?.signal.aborted) {
            return;
          }
          for (let c = rangeChunkStart; c <= rangeChunkEnd; c += 1) {
            lazyInFlightChunksRef.current.delete(c);
          }
          const fetched = res.rows ?? [];
          const nextTotal =
            typeof res.rowCount === 'number' ? res.rowCount : lazyTotalCount;
          if (
            typeof res.rowCount === 'number' &&
            res.rowCount !== lazyTotalCount
          ) {
            setLazyTotalCount(res.rowCount);
          }
          for (const cid of collectCompletedChunkIds({
            rangeStart: range.start,
            fetchedLength: fetched.length,
            chunkSize: lazyLoadingChunkSize,
            totalRowCount: nextTotal,
          })) {
            lazyLoadedChunksRef.current.add(cid);
          }
          setLazyRowMap((prev) =>
            mergeLazyRowsIntoMap(prev, range.start, fetched),
          );
        })
        .catch((err) => {
          lazyChunkControllersRef.current.delete(reqKey);
          if (
            lazyQueryEpochRef.current !== epoch ||
            isAbortLikeError(err, controller?.signal)
          ) {
            return;
          }
          for (let c = rangeChunkStart; c <= rangeChunkEnd; c += 1) {
            lazyInFlightChunksRef.current.delete(c);
          }
          onDataSourceErrorRef.current?.(err);
        });
    }
  }, [
    dataSourceGetRowsRef,
    isViewportLazy,
    lazyChunkControllersRef,
    lazyInFlightChunksRef,
    lazyLoadedChunksRef,
    lazyLoadingChunkSize,
    lazyQueryEpochRef,
    lazyRowMap,
    lazyTotalCount,
    onDataSourceErrorRef,
    setLazyRowMap,
    setLazyTotalCount,
    stableFilterModel,
    stableSortModel,
    virtualWindowEndIndex,
    virtualWindowStartIndex,
  ]);
}
