import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import LinearProgress from '@mui/material/LinearProgress';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import {
  useLatest,
  useStableArray,
  useStableValue,
} from './core/reactHooks';
import {
  areDataSourcesEqual,
  areFilterModelsEqual,
  areShallowArraysEqual,
  areShallowRecordsEqual,
  areSortModelsEqual,
} from './core/stateEquality';
import type { Row } from '@tanstack/react-table';
import {
  GridCellModes,
  GridRowModes,
  type DataGridProProps,
  type GridCellModesModel,
  type GridCellRange,
  type GridChartModel,
  type GridColDef,
  type GridEditHistoryChange,
  type GridExportOptions,
  type GridPivotModel,
  type GridRowId,
  type GridRowModesModel,
  type GridSidebarPanel,
  type GridToolbarRenderProps,
  type GridValidRowModel,
} from './types';
import {
  GRID_CHECKBOX_SELECTION_FIELD,
  GRID_DETAIL_PANEL_TOGGLE_FIELD,
  GRID_REORDER_COL_FIELD,
  applyClipboardPasteMatrix,
  applyValueSetter,
  buildCellRangeClearUpdates,
  computeAutoFillUpdates,
  computeCellRangeStats,
  computeVirtualRowWindow,
  createEditHistoryState,
  evaluateEditCellValidation,
  createRowFilterPredicate,
  getDensityMetrics,
  isHierarchyColId,
  normalizeCellRange,
  parseTsvClipboardMatrix,
  pushEditHistoryEntry,
  redoEditHistory,
  resolveCellValue,
  resolveRowId,
  serializeCellRangeToTsv,
  serializeCellsToTsv,
  serializeRowsToCsv,
  undoEditHistory,
  upsertExactValueFilter,
  validateAndMergeRowEdits,
  type EditHistoryState,
  type TreeFlatRow,
} from './core/gridCore';
import { buildPivotTable } from './core/pivotEngine';
import { getChartEligibleFields } from './core/chartEngine';
import { computeColSpanRow, computeRowSpanMatrix } from './core/spanEngine';
import { createDataSourceCache } from './core/serverDataEngine';
import {
  buildServerTreeVisibleRows,
  type ServerTreeDisplayRow,
} from './core/serverTreeEngine';
import { resolveLocaleText } from './core/localeText';
import {
  applyRowUpdates,
  createGridEventBus,
  normalizeExportOptions,
  renderGridSlot,
  resolvePanelOpenTarget,
  resolveToolbarVisibility,
} from './core/gridApiHelpers';
import {
  computeAutoPageSize,
  computeVirtualColumnWindow,
} from './core/columnVirtualizer';
import {
  buildLazyHydratedSnapshot,
  collectCompletedChunkIds,
  computeMissingChunkRanges,
  isChunkSpanOutsideViewport,
  mergeLazyRowsIntoMap,
} from './core/lazyViewportEngine';
import {
  useDataGridPro,
  type ColumnMetaExt,
  type DataGridFeatures,
} from './core/useDataGridPro';
import { GridToolbar } from './components/GridToolbar';
import { GridRowGroupingBar } from './components/GridRowGroupingBar';
import { GridColumnsPanel } from './components/GridColumnsPanel';
import { GridFilterPanel } from './components/GridFilterPanel';
import { GridColumnHeader } from './components/GridColumnHeader';
import { GridColumnGroupHeaderRow } from './components/GridColumnGroupHeaderRow';
import { GridHeaderFilterRow } from './components/GridHeaderFilterRow';
import { GridColumnMenu } from './components/GridColumnMenu';
import { GridListView } from './components/GridListView';
import {
  GridBodyRow,
  GridLazySkeletonRow,
  type GridBodyRowActions,
} from './components/GridBodyRow';
import {
  GridCellContextMenu,
  type CellContextMenuState,
} from './components/GridCellContextMenu';
import type { EditCommitNavigation } from './components/GridEditCell';
import { GridPinnedRowsSection } from './components/GridPinnedRowsSection';
import { GridAggregationFooterRow } from './components/GridAggregationFooterRow';
import { GridTreeGroupRow } from './components/GridTreeGroupRow';
import { GridFooter } from './components/GridFooter';
import { GridEmptyOverlay, GridLoadingOverlay } from './components/GridOverlays';
import {
  DATA_GRID_STATIC_STYLES,
  buildDataGridPalette,
  buildDataGridThemeVars,
  type DataGridPaletteTokens,
} from './gridStaticStyles';

const DEFAULT_PAGE_SIZE_OPTIONS: number[] = [10, 25, 50, 100];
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

const LazyGridSidebar = React.lazy(() =>
  import('./components/GridSidebar').then((m) => ({
    default: m.GridSidebar as unknown as React.ComponentType<
      Record<string, unknown>
    >,
  })),
) as unknown as <R extends GridValidRowModel>(
  props: React.ComponentProps<
    typeof import('./components/GridSidebar').GridSidebar<R>
  >,
) => React.ReactElement | null;

const LazyGridChartsPanel = React.lazy(() =>
  import('./components/GridChartsPanel').then((m) => ({
    default: m.GridChartsPanel as unknown as React.ComponentType<
      Record<string, unknown>
    >,
  })),
) as unknown as <R extends GridValidRowModel>(
  props: React.ComponentProps<
    typeof import('./components/GridChartsPanel').GridChartsPanel<R>
  >,
) => React.ReactElement | null;

const LazyGridPrintPreviewDialog = React.lazy(() =>
  import('./components/GridPrintPreviewDialog').then((m) => ({
    default: m.GridPrintPreviewDialog as unknown as React.ComponentType<
      Record<string, unknown>
    >,
  })),
) as unknown as <R extends GridValidRowModel>(
  props: React.ComponentProps<
    typeof import('./components/GridPrintPreviewDialog').GridPrintPreviewDialog<R>
  >,
) => React.ReactElement | null;

function attachRowDragGhost(
  e: React.DragEvent<HTMLElement>,
  label: string,
  palette: DataGridPaletteTokens,
) {
  const ghost = document.createElement('div');
  ghost.textContent = label;
  ghost.style.position = 'fixed';
  ghost.style.top = '-9999px';
  ghost.style.left = '-9999px';
  ghost.style.padding = '8px 14px';
  ghost.style.background = palette.bg;
  ghost.style.color = palette.textPrimary;
  ghost.style.border = `1px solid ${palette.primary}`;
  ghost.style.borderRadius = '4px';
  ghost.style.boxShadow = palette.dragGhostShadow;
  ghost.style.fontSize = '13px';
  ghost.style.fontWeight = '500';
  ghost.style.fontFamily =
    "'Plus Jakarta Sans', 'Noto Sans SC', -apple-system, sans-serif";
  ghost.style.whiteSpace = 'nowrap';
  ghost.style.pointerEvents = 'none';
  document.body.appendChild(ghost);
  e.dataTransfer.setDragImage(ghost, 20, 16);
  requestAnimationFrame(() => {
    if (ghost.parentNode) {
      ghost.parentNode.removeChild(ghost);
    }
  });
}

export function DataGridPro<R extends GridValidRowModel>(
  props: DataGridProProps<R>,
) {
  const theme = useTheme();
  const gridPalette = useMemo(() => buildDataGridPalette(theme), [theme]);
  const gridThemeVars = useMemo(() => buildDataGridThemeVars(theme), [theme]);
  const {
    apiRef,
    rows: rawRows,
    columns: rawColumns,
    getRowId,
    height = 620,
    rowHeight,
    columnHeaderHeight,
    autoHeight = false,
    autoPageSize = false,
    disableVirtualization = false,
    columnBufferPx = 150,
    columnVirtualizeThreshold = 20,
    loading = false,
    loadingOverlayVariant,
    paginationMode,
    sortingMode,
    filterMode,
    rowCount: externalRowCount,
    dataSource: rawDataSource,
    dataSourceCache,
    onDataSourceError,
    lazyLoading = false,
    lazyLoadingChunkSize = 25,
    listView = false,
    listViewColumn,
    checkboxSelection = false,
    disableRowSelectionOnClick = false,
    disableMultipleRowSelection = false,
    isCellEditable,
    getRowHeight,
    getRowSpacing,
    getRowClassName,
    getCellClassName,
    showCellVerticalBorder = false,
    showColumnVerticalBorder = false,
    pinnedColumnsSectionSeparator = 'border-and-shadow',
    disableColumnReorder = false,
    disableColumnMenu = false,
    disableColumnFilter = false,
    disableColumnSelector = false,
    disableDensitySelector = false,
    disableColumnPinning = false,
    headerFilters = false,
    columnGroupHeaderHeight = 46,
    pinnedRows,
    rowReordering = false,
    onRowOrderChange,
    editMode = 'cell',
    cellModesModel,
    onCellModesModelChange,
    rowModesModel,
    onRowModesModelChange,
    groupingColDef,
    cellSelection = false,
    splitClipboardPastedText,
    processCellPaste,
    onClipboardCopy,
    onClipboardPaste,
    onClipboardClear,
    onCellAutoFill,
    onUndoRedo,
    onExport,
    pivotMode = false,
    onPivotModeChange,
    pivotModel: controlledPivotModel,
    onPivotModelChange,
    sidebarPanel: controlledSidebarPanel,
    onSidebarPanelChange,
    defaultSidebarPanel = null,
    chartsIntegration = true,
    chartsPanelOpen: controlledChartsPanelOpen,
    onChartsPanelOpenChange,
    defaultChartsPanelOpen = false,
    rowSpanning = false,
    virtualizeThreshold = 40,
    onRowsScrollEnd,
    scrollEndThreshold = 80,
    getDetailPanelContent,
    getDetailPanelHeight,
    keepDetailContentMounted = false,
    processRowUpdate: externalProcessRowUpdate,
    onProcessRowUpdateError,
    pagination = true,
    pageSizeOptions: rawPageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
    onRowClick,
    onRowDoubleClick,
    onCellClick,
    onCellDoubleClick,
    onColumnHeaderClick,
    onColumnOrderChange,
    onColumnWidthChange,
    onDeleteSelectedRows,
    onRowsUpdate,
    localeText: localeTextInput,
    hideFooter = false,
    hideFooterPagination = false,
    hideFooterSelectedRowCount = false,
    slots,
    slotProps,
    showToolbar,
    disableToolbar = false,
    emptyStateAction,
    ariaLabel = '企业级数据表格',
  } = props;

  // Stabilize parent inline arrays & dataSource wrapper objects so unchanged inputs avoid full recomputes/refetches
  const rows = useStableArray(rawRows);
  const columns = useStableArray(rawColumns);
  const dataSource = useStableValue(rawDataSource, areDataSourcesEqual);
  const pageSizeOptions = useStableArray(rawPageSizeOptions);

  const effectiveShowToolbar = resolveToolbarVisibility({
    showToolbar,
    disableToolbar,
  });

  const localeText = useMemo(
    () => resolveLocaleText(localeTextInput),
    [localeTextInput],
  );
  const [eventBus] = useState(() => createGridEventBus());
  const eventBusRef = useRef(eventBus);
  const [internalRowOverride, setInternalRowOverride] = useState<{
    baseRows: R[];
    rows: R[];
  } | null>(null);

  // Pivot Mode controlled/uncontrolled model & docked sidebar state
  const [internalPivotModel, setInternalPivotModel] = useState<GridPivotModel>(
    () => ({
      rows: columns[0] ? [columns[0].field] : [],
      columns: [],
      values: [],
    }),
  );
  const effectivePivotModel = controlledPivotModel ?? internalPivotModel;
  const handlePivotModelChange = useCallback(
    (next: GridPivotModel) => {
      if (controlledPivotModel === undefined) {
        setInternalPivotModel(next);
      }
      onPivotModelChange?.(next);
    },
    [controlledPivotModel, onPivotModelChange],
  );

  const [internalSidebarPanel, setInternalSidebarPanel] =
    useState<GridSidebarPanel | null>(
      pivotMode ? 'pivot' : defaultSidebarPanel,
    );
  const activeSidebarPanel =
    controlledSidebarPanel !== undefined
      ? controlledSidebarPanel
      : internalSidebarPanel;
  const activeSidebarPanelRef = useRef(activeSidebarPanel);
  activeSidebarPanelRef.current = activeSidebarPanel;
  const setActiveSidebarPanel = useCallback(
    (next: GridSidebarPanel | null) => {
      if (controlledSidebarPanel === undefined) {
        setInternalSidebarPanel(next);
      }
      onSidebarPanelChange?.(next);
    },
    [controlledSidebarPanel, onSidebarPanelChange],
  );
  const [internalChartsPanelOpen, setInternalChartsPanelOpen] = useState(
    defaultChartsPanelOpen,
  );
  const chartsPanelOpen =
    controlledChartsPanelOpen !== undefined
      ? controlledChartsPanelOpen
      : internalChartsPanelOpen;
  const chartsPanelOpenRef = useRef(chartsPanelOpen);
  chartsPanelOpenRef.current = chartsPanelOpen;
  const setChartsPanelOpen = useCallback(
    (updater: boolean | ((prev: boolean) => boolean)) => {
      const next =
        typeof updater === 'function'
          ? updater(chartsPanelOpenRef.current)
          : updater;
      if (controlledChartsPanelOpen === undefined) {
        setInternalChartsPanelOpen(next);
      }
      onChartsPanelOpenChange?.(next);
    },
    [controlledChartsPanelOpen, onChartsPanelOpenChange],
  );
  const [printPreviewOpen, setPrintPreviewOpen] = useState(false);

  const [chartModel, setChartModel] = useState<GridChartModel>(() => {
    const { dimensionColumns, valueColumns } = getChartEligibleFields(columns);
    const defaultDim =
      dimensionColumns.find((c) => c.type === 'singleSelect') ??
      dimensionColumns[0] ??
      columns[0];
    const defaultVal =
      valueColumns.find((c) => c.type === 'number') ??
      valueColumns[0] ??
      columns[0];
    return {
      chartType: 'bar',
      dimensionField: defaultDim?.field ?? '',
      valueField: defaultVal?.field ?? '',
      aggFunc: defaultVal?.type === 'number' ? 'sum' : 'size',
    };
  });

  const prevPivotModeRef = useRef(pivotMode);
  useEffect(() => {
    if (pivotMode && !prevPivotModeRef.current) {
      setActiveSidebarPanel('pivot');
      setChartsPanelOpen(false);
    } else if (
      !pivotMode &&
      prevPivotModeRef.current &&
      activeSidebarPanelRef.current === 'pivot'
    ) {
      setActiveSidebarPanel(null);
    }
    prevPivotModeRef.current = pivotMode;
  }, [pivotMode, setActiveSidebarPanel, setChartsPanelOpen]);

  const pivotResult = useMemo(() => {
    if (!pivotMode) return null;
    return buildPivotTable(rows, columns, effectivePivotModel);
  }, [columns, effectivePivotModel, pivotMode, rows]);

  const effectiveCheckboxSelection = pivotMode ? false : checkboxSelection;
  const effectiveRowReordering = pivotMode ? false : rowReordering;
  const effectiveHeaderFilters = pivotMode ? false : headerFilters;
  const effectivePinnedRows = pivotMode ? undefined : pinnedRows;
  const effectiveDetailPanelContent = pivotMode
    ? undefined
    : getDetailPanelContent;
  const effectiveCellSelection = pivotMode ? false : cellSelection;
  const effectivePagination = pivotMode ? false : pagination;
  const effectiveColumns = useMemo<GridColDef<R>[]>(
    () =>
      pivotMode && pivotResult
        ? (pivotResult.columns as unknown as GridColDef<R>[])
        : columns,
    [columns, pivotMode, pivotResult],
  );

  const pivotGetRowId = useCallback(
    (r: R) => String((r as Record<string, unknown>).id ?? ''),
    [],
  );
  const effectiveGetRowId = pivotMode ? pivotGetRowId : getRowId;

  const [viewportWidth, setViewportWidth] = useState<number>(0);

  // Built-in official MUI X DataSource async state & cache
  const defaultDataSourceCacheInitRef = useRef<ReturnType<
    typeof createDataSourceCache<R>
  > | null>(null);
  if (defaultDataSourceCacheInitRef.current === null && dataSourceCache === undefined) {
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

  // Official MUI X Pro Server-Side Tree Data & Viewport Chunked Lazy Loading state
  const hasDataSource = Boolean(dataSource && !pivotMode);
  const isServerTreeMode = Boolean(
    hasDataSource &&
      props.treeData &&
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
  const lazyChunkControllersInitRef = useRef<
    Map<
      string,
      {
        controller: AbortController;
        chunkStart: number;
        chunkEnd: number;
        chunkIds: number[];
      }
    > | null
  >(null);
  if (lazyChunkControllersInitRef.current === null) {
    lazyChunkControllersInitRef.current = new Map();
  }
  const lazyChunkControllersRef =
    lazyChunkControllersInitRef as React.MutableRefObject<
      Map<
        string,
        {
          controller: AbortController;
          chunkStart: number;
          chunkEnd: number;
          chunkIds: number[];
        }
      >
    >;
  const lazyQueryEpochRef = useRef<number>(0);
  const lazyHydratedSnapshot = useMemo(
    () => (isViewportLazy ? buildLazyHydratedSnapshot(lazyRowMap) : null),
    [isViewportLazy, lazyRowMap],
  );
  const lazyHydratedRows = (lazyHydratedSnapshot?.rows ?? EMPTY_ROWS) as R[];
  const lazyHydratedIndices = lazyHydratedSnapshot?.absIndices;
  const lazyAbsIndexByRow = lazyHydratedSnapshot?.absIndexByRow;

  // Server-Side Tree Data lazy branch cache & expand/loading maps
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

  const effectivePaginationMode =
    paginationMode ?? (hasDataSource ? 'server' : 'client');
  const effectiveSortingMode =
    sortingMode ?? (hasDataSource ? 'server' : 'client');
  const effectiveFilterMode =
    filterMode ?? (hasDataSource ? 'server' : 'client');
  const effectiveClientRows =
    internalRowOverride && internalRowOverride.baseRows === rows
      ? internalRowOverride.rows
      : rows;
  const serverTreeSourceRows = useMemo(
    () => (isServerTreeMode ? serverTreeVisibleRows.map((item) => item.row) : []),
    [isServerTreeMode, serverTreeVisibleRows],
  );
  const effectiveSourceRows = isViewportLazy
    ? lazyHydratedRows
    : isServerTreeMode
      ? serverTreeSourceRows
      : hasDataSource
        ? dsRows
        : effectiveClientRows;
  const effectiveRowCount = isViewportLazy
    ? lazyTotalCount
    : isServerTreeMode
      ? serverTreeVisibleRows.length
      : hasDataSource
        ? dsRowCount
        : externalRowCount;
  const effectiveLoading = isViewportLazy
    ? loading || lazyInitialLoading
    : loading || (hasDataSource && dsLoading);

  const onDataSourceErrorRef = useLatest(onDataSourceError);

  // Lazy O(1) row lookup cache: zero upfront cost when unused; resolves canonical row IDs & getRow(id) in O(1)
  const rowLookupCacheRef = useRef<{
    sourceRows: R[];
    getRowId: ((row: R) => GridRowId) | undefined;
    lazyIndices: readonly number[] | undefined;
    byId: Map<string, R> | null;
    idByRow: Map<R, GridRowId> | null;
  }>({
    sourceRows: effectiveSourceRows,
    getRowId: effectiveGetRowId,
    lazyIndices: lazyHydratedIndices,
    byId: null,
    idByRow: null,
  });

  const syncRowLookupCache = useCallback(() => {
    const cache = rowLookupCacheRef.current;
    if (
      cache.sourceRows !== effectiveSourceRows ||
      cache.getRowId !== effectiveGetRowId ||
      cache.lazyIndices !== lazyHydratedIndices
    ) {
      cache.sourceRows = effectiveSourceRows;
      cache.getRowId = effectiveGetRowId;
      cache.lazyIndices = lazyHydratedIndices;
      cache.byId = null;
      cache.idByRow = null;
    }
    return cache;
  }, [effectiveGetRowId, effectiveSourceRows, lazyHydratedIndices]);

  const getOrBuildRowByIdMap = useCallback((): Map<string, R> => {
    const cache = syncRowLookupCache();
    if (cache.byId) return cache.byId;
    const byId = new Map<string, R>();
    for (let i = 0; i < effectiveSourceRows.length; i += 1) {
      const row = effectiveSourceRows[i];
      const effectiveIdx =
        lazyHydratedIndices && i < lazyHydratedIndices.length
          ? lazyHydratedIndices[i]
          : i;
      const rid = resolveRowId(row, effectiveIdx, effectiveGetRowId);
      byId.set(String(rid), row);
    }
    cache.byId = byId;
    return byId;
  }, [
    effectiveGetRowId,
    effectiveSourceRows,
    lazyHydratedIndices,
    syncRowLookupCache,
  ]);

  const getOrBuildIdByRowMap = useCallback((): Map<R, GridRowId> => {
    const cache = syncRowLookupCache();
    if (cache.idByRow) return cache.idByRow;
    const idByRow = new Map<R, GridRowId>();
    for (let i = 0; i < effectiveSourceRows.length; i += 1) {
      const row = effectiveSourceRows[i];
      const effectiveIdx =
        lazyHydratedIndices && i < lazyHydratedIndices.length
          ? lazyHydratedIndices[i]
          : i;
      idByRow.set(row, resolveRowId(row, effectiveIdx, effectiveGetRowId));
    }
    cache.idByRow = idByRow;
    return idByRow;
  }, [
    effectiveGetRowId,
    effectiveSourceRows,
    lazyHydratedIndices,
    syncRowLookupCache,
  ]);

  const resolveCanonicalRowId = useCallback(
    (row: R, fallbackIndex = 0): GridRowId => {
      if (effectiveGetRowId) {
        return effectiveGetRowId(row);
      }
      if (typeof row.id === 'string' || typeof row.id === 'number') {
        return row.id;
      }
      const found = getOrBuildIdByRowMap().get(row);
      if (found !== undefined) {
        return found;
      }
      return fallbackIndex;
    },
    [effectiveGetRowId, getOrBuildIdByRowMap],
  );
  const resolveCanonicalRowIdRef = useLatest(resolveCanonicalRowId);

  // Unified row update pipeline: supports official MUI X dataSource.updateRow optimistic updates + automatic rollback
  const dataSourceUpdateRow = dataSource?.updateRow;
  const processRowUpdate = useMemo<
    ((newRow: R, oldRow: R) => R | Promise<R>) | undefined
  >(() => {
    if (hasDataSource && dataSourceUpdateRow) {
      return async (newRow: R, oldRow: R): Promise<R> => {
        const hasExplicitId =
          Boolean(effectiveGetRowId) ||
          typeof oldRow.id === 'string' ||
          typeof oldRow.id === 'number';
        const targetId = String(resolveCanonicalRowIdRef.current(oldRow, 0));
        let currentRef: R = oldRow;
        const matchesRow = (item: R, idx: number, expectedRef: R) =>
          hasExplicitId
            ? String(resolveRowId(item, idx, effectiveGetRowId)) === targetId
            : item === expectedRef ||
              String(resolveRowId(item, idx, effectiveGetRowId)) === targetId;
        const patchList = (list: R[], replacement: R, expectedRef: R) => {
          let changed = false;
          const next = list.map((item, idx) => {
            if (matchesRow(item, idx, expectedRef)) {
              changed = true;
              return replacement;
            }
            return item;
          });
          return changed ? next : list;
        };
        const patchAllLocalServerStores = (
          replacement: R,
          expectedRef: R,
        ) => {
          setDsRows((prev) => patchList(prev, replacement, expectedRef));
          setServerTreeChildrenMap((prev) => {
            const keys = Object.keys(prev);
            if (keys.length === 0) return prev;
            let anyChanged = false;
            const next: Record<string, R[]> = {};
            for (const k of keys) {
              const branchList = prev[k];
              let branchChanged = false;
              const nextBranch = branchList.map((item, idx) => {
                const hit = hasExplicitId
                  ? String(resolveRowId(item, idx, effectiveGetRowId)) === targetId
                  : item === expectedRef;
                if (hit) {
                  branchChanged = true;
                  return replacement;
                }
                return item;
              });
              if (branchChanged) {
                anyChanged = true;
                next[k] = nextBranch;
              } else {
                next[k] = branchList;
              }
            }
            return anyChanged ? next : prev;
          });
          setLazyRowMap((prev) => {
            if (prev.size === 0) return prev;
            let changed = false;
            const next = new Map(prev);
            for (const [idx, item] of prev.entries()) {
              if (matchesRow(item, idx, expectedRef)) {
                next.set(idx, replacement);
                changed = true;
              }
            }
            return changed ? next : prev;
          });
        };

        // 1. Optimistic UI update
        patchAllLocalServerStores(newRow, currentRef);
        currentRef = newRow;
        try {
          const confirmed = await dataSourceUpdateRow({
            newRow,
            oldRow,
            previousRow: oldRow,
          });
          const authoritative = confirmed ?? newRow;
          patchAllLocalServerStores(authoritative, currentRef);
          currentRef = authoritative;
          activeDataSourceCache?.clear();
          if (externalProcessRowUpdate) {
            await externalProcessRowUpdate(authoritative, oldRow);
          }
          return authoritative;
        } catch (err) {
          // 2. Roll back optimistic state cleanly on server rejection
          patchAllLocalServerStores(oldRow, currentRef);
          onDataSourceErrorRef.current?.(err);
          throw err;
        }
      };
    }
    return externalProcessRowUpdate;
  }, [
    activeDataSourceCache,
    dataSourceUpdateRow,
    effectiveGetRowId,
    externalProcessRowUpdate,
    hasDataSource,
    onDataSourceErrorRef,
    resolveCanonicalRowIdRef,
  ]);

  const handleWrappedColumnOrderChange = useCallback(
    (params: Parameters<NonNullable<DataGridProProps<R>['onColumnOrderChange']>>[0]) => {
      onColumnOrderChange?.(params);
      eventBusRef.current.publish('columnOrderChange', params);
    },
    [onColumnOrderChange],
  );

  const handleWrappedColumnWidthChange = useCallback(
    (params: Parameters<NonNullable<DataGridProProps<R>['onColumnWidthChange']>>[0]) => {
      onColumnWidthChange?.(params);
      eventBusRef.current.publish('columnWidthChange', params);
    },
    [onColumnWidthChange],
  );

  const effectiveHookProps = useMemo<DataGridProProps<R>>(() => {
    if (pivotMode && pivotResult) {
      return {
        ...props,
        rows: pivotResult.rows as unknown as R[],
        columns: pivotResult.columns as unknown as GridColDef<R>[],
        getRowId: pivotGetRowId,
        columnGroupingModel: pivotResult.columnGroupingModel,
        aggregationModel: pivotResult.aggregationModel,
        checkboxSelection: false,
        rowReordering: false,
        getDetailPanelContent: undefined,
        treeData: false,
        rowGroupingModel: [],
        pinnedRows: undefined,
        pagination: false,
        paginationMode: 'client',
        sortingMode: 'client',
        filterMode: 'client',
        rowCount: undefined,
        onColumnOrderChange: handleWrappedColumnOrderChange,
        onColumnWidthChange: handleWrappedColumnWidthChange,
      };
    }
    return {
      ...props,
      rows: effectiveSourceRows,
      treeData: isServerTreeMode ? false : props.treeData,
      pagination: isViewportLazy || isServerTreeMode ? false : effectivePagination,
      paginationMode: effectivePaginationMode,
      sortingMode: effectiveSortingMode,
      filterMode: effectiveFilterMode,
      rowCount: effectiveRowCount,
      onColumnOrderChange: handleWrappedColumnOrderChange,
      onColumnWidthChange: handleWrappedColumnWidthChange,
    };
  }, [
    effectiveFilterMode,
    effectivePagination,
    effectivePaginationMode,
    effectiveRowCount,
    effectiveSortingMode,
    effectiveSourceRows,
    handleWrappedColumnOrderChange,
    handleWrappedColumnWidthChange,
    isServerTreeMode,
    isViewportLazy,
    pivotGetRowId,
    pivotMode,
    pivotResult,
    props,
  ]);

  const pivotInternalOptions = useMemo(
    () =>
      pivotMode && pivotResult
        ? {
            pivotMode: true,
            pivotModel: effectivePivotModel,
            pivotPinnedOverride: {
              left: pivotResult.pinnedLeftFields,
              right: pivotResult.pinnedRightFields,
            },
            viewportWidth,
          }
        : {
            viewportWidth,
            lazyRowAbsIndices: isViewportLazy ? lazyHydratedIndices : undefined,
            lazyAbsIndexByRow: isViewportLazy ? lazyAbsIndexByRow : undefined,
          },
    [
      effectivePivotModel,
      isViewportLazy,
      lazyAbsIndexByRow,
      lazyHydratedIndices,
      pivotMode,
      pivotResult,
      viewportWidth,
    ],
  );

  const {
    table,
    idLookup,
    density,
    setDensity,
    sortModel,
    paginationModel,
    setPaginationModel,
    filterModel,
    setFilterModel,
    activeFilterCount,
    hasActiveFilter,
    isSortedOrFiltered,
    pinnedLayout,
    columnGroupHeaderRows,
    columnVisibility,
    selectedIds,
    setRowSelectionModel,
    selectRow,
    selectRowRange,
    expandedRowIds,
    hasTreeData,
    hasRowGrouping,
    hierarchyFields,
    rowGroupingModel,
    setRowGroupingModel,
    rowGroupingColumnMode,
    setRowGroupingColumnMode,
    toggleRowGroupingColumn,
    addRowGroupingColumn,
    reorderRowGroupingColumn,
    removeRowGroupingColumn,
    clearRowGrouping,
    treeFlatRows,
    expandedTreeGroups,
    toggleTreeGroup,
    expandAllTreeGroups,
    collapseAllTreeGroups,
    aggregationModel,
    setAggregationModel,
    setColumnAggregation,
    setSortModel,
    setColumnVisibilityModel,
    setColumnVisibilityField,
    setColumnWidth,
    exportState,
    restoreState,
    filteredRows,
    pinColumn,
    reorderColumn,
    swapColumns,
    toggleDetailPanel,
    setColumnSort,
    toggleColumnSort,
    hideColumn,
    showAllColumns,
    resetColumnWidths,
    autosizeColumn,
    autosizeAllColumns,
    addFilterForColumn,
    setHeaderFilterValue,
    setHeaderFilterOperator,
    setQuickFilterText,
    setQuickFilterValues,
    clearAllFilters,
    clearSelection,
    getVisibleDataColDefs,
    formatCellValue,
  } = useDataGridPro(effectiveHookProps, pivotInternalOptions);

  // Structural stability without JSON.stringify allocations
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
    dsRetryTick,
    effectivePagination,
    hasDataSource,
    isServerTreeMode,
    isViewportLazy,
    onDataSourceErrorRef,
    paginationModel.page,
    paginationModel.pageSize,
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
    onDataSourceErrorRef,
    stableFilterModel,
    stableSortModel,
  ]);

  const hasHierarchy = hasTreeData || hasRowGrouping;
  const effectiveListView = Boolean(
    listView && !pivotMode && !hasHierarchy && !isViewportLazy,
  );

  const baseDensityMetrics = getDensityMetrics(density);
  const densityMetrics = useMemo(
    () => ({
      ...baseDensityMetrics,
      rowHeight:
        typeof rowHeight === 'number' && rowHeight > 0
          ? rowHeight
          : baseDensityMetrics.rowHeight,
      headerHeight:
        typeof columnHeaderHeight === 'number' && columnHeaderHeight > 0
          ? columnHeaderHeight
          : baseDensityMetrics.headerHeight,
    }),
    [baseDensityMetrics, columnHeaderHeight, rowHeight],
  );
  const stickyHeaderTotalHeight =
    columnGroupHeaderRows.length * columnGroupHeaderHeight +
    densityMetrics.headerHeight +
    (effectiveHeaderFilters ? 54 : 0);
  const hasAggregationRow = Object.keys(aggregationModel).length > 0;
  const bottomPinnedHeight =
    (effectivePinnedRows?.bottom?.length ?? 0) * densityMetrics.rowHeight;
  const aggregationRowHeight = hasAggregationRow
    ? Math.max(densityMetrics.rowHeight, 48)
    : 0;

  // Toolbar popovers & column header menu state
  const columnsButtonRef = useRef<HTMLButtonElement | null>(null);
  const filterButtonRef = useRef<HTMLButtonElement | null>(null);
  const [columnsAnchor, setColumnsAnchor] = useState<HTMLElement | null>(null);
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null);
  const [columnMenuState, setColumnMenuState] = useState<{
    anchorEl: HTMLElement | null;
    field: string | null;
  }>({ anchorEl: null, field: null });
  const [cellContextMenu, setCellContextMenu] =
    useState<CellContextMenuState | null>(null);

  // Edit History Undo / Redo state (tracks cell edit, row edit, paste, and autofill)
  const [editHistory, setEditHistory] = useState<EditHistoryState<R>>(() =>
    createEditHistoryState<R>(50),
  );
  const editHistoryRef = useRef(editHistory);
  editHistoryRef.current = editHistory;
  const isApplyingHistoryRef = useRef(false);

  const recordEditBatch = useCallback(
    (label: string, changes: GridEditHistoryChange<R>[]) => {
      if (isApplyingHistoryRef.current || changes.length === 0) return;
      const next = pushEditHistoryEntry(editHistoryRef.current, {
        label,
        changes,
      });
      editHistoryRef.current = next;
      setEditHistory(next);
    },
    [],
  );

  const handleUndo = useCallback(async () => {
    if (!processRowUpdate || pivotMode || isApplyingHistoryRef.current) return;
    const { state: nextState, batch } = undoEditHistory(editHistoryRef.current);
    if (!batch) return;
    isApplyingHistoryRef.current = true;
    try {
      for (let i = batch.changes.length - 1; i >= 0; i -= 1) {
        const change = batch.changes[i];
        await processRowUpdate(change.oldRow, change.newRow);
      }
      editHistoryRef.current = nextState;
      setEditHistory(nextState);
      onUndoRedo?.({
        action: 'undo',
        rowCount: batch.changes.length,
        label: batch.label,
      });
    } catch (err) {
      onProcessRowUpdateError?.(err);
    } finally {
      isApplyingHistoryRef.current = false;
    }
  }, [onProcessRowUpdateError, onUndoRedo, pivotMode, processRowUpdate]);

  const handleRedo = useCallback(async () => {
    if (!processRowUpdate || pivotMode || isApplyingHistoryRef.current) return;
    const { state: nextState, batch } = redoEditHistory(editHistoryRef.current);
    if (!batch) return;
    isApplyingHistoryRef.current = true;
    try {
      for (const change of batch.changes) {
        await processRowUpdate(change.newRow, change.oldRow);
      }
      editHistoryRef.current = nextState;
      setEditHistory(nextState);
      onUndoRedo?.({
        action: 'redo',
        rowCount: batch.changes.length,
        label: batch.label,
      });
    } catch (err) {
      onProcessRowUpdateError?.(err);
    } finally {
      isApplyingHistoryRef.current = false;
    }
  }, [onProcessRowUpdateError, onUndoRedo, pivotMode, processRowUpdate]);

  const [quickInput, setQuickInput] = useState(() =>
    (filterModel.quickFilterValues ?? []).join(' '),
  );
  const quickFilterValuesSig = (filterModel.quickFilterValues ?? []).join(' ');
  useEffect(() => {
    setQuickInput((prev) => {
      const prevNormalized = prev
        .split(/\s+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .join(' ');
      return prevNormalized === quickFilterValuesSig
        ? prev
        : quickFilterValuesSig;
    });
  }, [quickFilterValuesSig]);

  useEffect(() => {
    if (!effectiveShowToolbar) {
      setColumnsAnchor((prev) => (prev && !prev.isConnected ? null : prev));
      setFilterAnchor((prev) => (prev && !prev.isConnected ? null : prev));
    }
  }, [effectiveShowToolbar]);

  // Official MUI X live column drag-reorder state + swap cooldown to prevent width-mismatch jitter
  const [draggedField, setDraggedField] = useState<string | null>(null);
  const lastSwapRef = useRef<{ target: string; ts: number }>({
    target: '',
    ts: 0,
  });

  // Official MUI X Pro row drag-reorder state (+ synchronous ref for fast drags)
  const [draggedRowId, setDraggedRowId] = useState<GridRowId | null>(null);
  const draggedRowIdRef = useRef<GridRowId | null>(null);
  const [rowDropTarget, setRowDropTarget] = useState<{
    rowId: GridRowId;
    position: 'before' | 'after';
  } | null>(null);

  // Inline cell editing state (editMode="cell")
  const [editingCell, setEditingCell] = useState<{
    rowId: GridRowId;
    field: string;
    initialTypedValue?: string;
  } | null>(null);

  // Full row editing state (editMode="row")
  const [editingRow, setEditingRow] = useState<{
    rowId: GridRowId;
    focusField: string;
    initialTypedValue?: string;
    drafts: Record<string, unknown>;
  } | null>(null);

  useEffect(() => {
    setEditingCell(null);
    setEditingRow(null);
  }, [editMode]);

  // Official MUI X Excel-style cell range selection + Fill Handle state
  const [cellRange, setCellRange] = useState<GridCellRange | null>(null);
  const [fillPreviewRange, setFillPreviewRange] = useState<GridCellRange | null>(
    null,
  );
  const isDraggingSelectionRef = useRef(false);
  const isFillDraggingRef = useRef(false);
  const fillSourceRangeRef = useRef<GridCellRange | null>(null);
  const fillPreviewRangeRef = useRef<GridCellRange | null>(null);
  const commitAutoFillRef = useRef<
    (source: GridCellRange, target: GridCellRange) => Promise<void>
  >(async () => {});

  // Official MUI X Shift+Click checkbox range selection anchor
  const lastCheckedRowIdRef = useRef<string | null>(null);
  const shiftClickHandledRef = useRef(false);

  useEffect(() => {
    if (!effectiveCellSelection) {
      setCellRange(null);
      setFillPreviewRange(null);
      isDraggingSelectionRef.current = false;
      isFillDraggingRef.current = false;
      fillSourceRangeRef.current = null;
      fillPreviewRangeRef.current = null;
      return;
    }
    const handleGlobalMouseUp = () => {
      isDraggingSelectionRef.current = false;
      if (isFillDraggingRef.current) {
        isFillDraggingRef.current = false;
        const src = fillSourceRangeRef.current;
        const target = fillPreviewRangeRef.current;
        fillSourceRangeRef.current = null;
        fillPreviewRangeRef.current = null;
        setFillPreviewRange(null);
        if (src && target) {
          void commitAutoFillRef.current(src, target);
        }
      }
    };
    window.addEventListener('mouseup', handleGlobalMouseUp);
    return () => {
      window.removeEventListener('mouseup', handleGlobalMouseUp);
    };
  }, [effectiveCellSelection]);

  // Clear cell selection when view geometry changes
  const paginationPageIndex = table.state.pagination.pageIndex;
  const paginationPageSize = table.state.pagination.pageSize;
  useEffect(() => {
    setCellRange(null);
    setFillPreviewRange(null);
  }, [
    hasHierarchy,
    rowGroupingModel,
    rowGroupingColumnMode,
    paginationPageIndex,
    paginationPageSize,
    filteredRows.length,
  ]);

  // Scroll edge, viewport metrics & row virtualization window state
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const scrollRafRef = useRef<number | null>(null);
  const scrollEndNotifiedRef = useRef(false);
  const [scrollMetrics, setScrollMetrics] = useState({
    scrollTop: 0,
    scrollLeft: 0,
    viewportHeight: 520,
  });
  const [scrollState, setScrollState] = useState({
    isScrolledLeft: false,
    isScrolledRight: false,
    isScrolledTop: false,
    isScrolledBottom: false,
  });

  const shouldVirtualizeRef = useRef(false);
  const shouldVirtualizeColumnsRef = useRef(false);
  const rowHeightRef = useRef(52);
  const columnBufferPxRef = useLatest(columnBufferPx);
  const expandedRowIdSet = useMemo(
    () => new Set<GridRowId>(expandedRowIds),
    [expandedRowIds],
  );
  const [everExpandedDetailIds, setEverExpandedDetailIds] = useState<
    Set<string>
  >(() => new Set());
  useEffect(() => {
    if (!keepDetailContentMounted || expandedRowIds.length === 0) return;
    setEverExpandedDetailIds((prev) => {
      let changed = false;
      for (let i = 0; i < expandedRowIds.length; i += 1) {
        if (!prev.has(String(expandedRowIds[i]))) {
          changed = true;
          break;
        }
      }
      if (!changed) return prev;
      const next = new Set(prev);
      for (let i = 0; i < expandedRowIds.length; i += 1) {
        next.add(String(expandedRowIds[i]));
      }
      return next;
    });
  }, [expandedRowIds, keepDetailContentMounted]);

  const syncScrollMetrics = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxScrollLeft = Math.max(0, el.scrollWidth - el.clientWidth);
    const isScrolledLeft = el.scrollLeft > 1;
    const isScrolledRight = maxScrollLeft - el.scrollLeft > 1;
    const isScrolledTop = el.scrollTop > 1;
    const remainingBottom = el.scrollHeight - el.clientHeight - el.scrollTop;
    const isScrolledBottom = remainingBottom > 1;

    setViewportWidth((prev) =>
      prev === el.clientWidth ? prev : el.clientWidth,
    );
    setScrollMetrics((prev) => {
      const rowH = Math.max(1, rowHeightRef.current);
      const nextScrollTop = shouldVirtualizeRef.current
        ? el.scrollTop === 0 ||
          Math.floor(el.scrollTop / rowH) !== Math.floor(prev.scrollTop / rowH)
          ? el.scrollTop
          : prev.scrollTop
        : prev.scrollTop;

      const colStep = Math.max(48, Math.floor(columnBufferPxRef.current / 3));
      const nextScrollLeft = shouldVirtualizeColumnsRef.current
        ? el.scrollLeft === 0 ||
          el.scrollLeft >= maxScrollLeft ||
          Math.abs(el.scrollLeft - prev.scrollLeft) >= colStep
          ? el.scrollLeft
          : prev.scrollLeft
        : prev.scrollLeft;

      if (
        prev.scrollTop === nextScrollTop &&
        prev.scrollLeft === nextScrollLeft &&
        prev.viewportHeight === el.clientHeight
      ) {
        return prev;
      }
      return {
        scrollTop: nextScrollTop,
        scrollLeft: nextScrollLeft,
        viewportHeight: el.clientHeight,
      };
    });
    setScrollState((prev) =>
      prev.isScrolledLeft === isScrolledLeft &&
      prev.isScrolledRight === isScrolledRight &&
      prev.isScrolledTop === isScrolledTop &&
      prev.isScrolledBottom === isScrolledBottom
        ? prev
        : { isScrolledLeft, isScrolledRight, isScrolledTop, isScrolledBottom },
    );

    // Official MUI X Pro onRowsScrollEnd trigger with GridRowScrollEndParams
    if (
      onRowsScrollEnd &&
      !effectiveLoading &&
      el.scrollHeight > el.clientHeight
    ) {
      if (remainingBottom <= scrollEndThreshold) {
        if (!scrollEndNotifiedRef.current) {
          scrollEndNotifiedRef.current = true;
          onRowsScrollEnd({
            viewportPageSize: Math.max(
              1,
              Math.floor(el.clientHeight / Math.max(1, densityMetrics.rowHeight)),
            ),
            virtualRowsCount: effectiveSourceRows.length,
          });
        }
      } else {
        scrollEndNotifiedRef.current = false;
      }
    }
  }, [
    densityMetrics.rowHeight,
    effectiveLoading,
    effectiveSourceRows.length,
    onRowsScrollEnd,
    scrollEndThreshold,
  ]);

  // Reset scroll-end notification lock whenever a new lazy batch finishes appending
  useEffect(() => {
    scrollEndNotifiedRef.current = false;
  }, [effectiveSourceRows.length]);

  const syncScrollMetricsRef = useLatest(syncScrollMetrics);

  const handleScrollerScroll = useCallback(() => {
    if (scrollRafRef.current !== null) return;
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null;
      syncScrollMetricsRef.current();
    });
  }, [syncScrollMetricsRef]);

  // Keep ResizeObserver mounted once for the scroller element; clean up pending rAF cleanly
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    syncScrollMetricsRef.current();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      syncScrollMetricsRef.current();
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
    };
  }, [effectiveListView, syncScrollMetricsRef]);

  // Re-sync scroll shadow/window metrics when structural dimensions change without tearing down ResizeObserver
  useEffect(() => {
    syncScrollMetricsRef.current();
  }, [
    columns,
    effectivePinnedRows,
    effectiveSourceRows.length,
    hasHierarchy,
    syncScrollMetricsRef,
    treeFlatRows?.length,
  ]);

  const handleQuickFilterInput = useCallback(
    (nextVal: string) => {
      setQuickInput(nextVal);
      React.startTransition(() => {
        setQuickFilterText(nextVal);
      });
    },
    [setQuickFilterText],
  );

  const handleClearAllFilters = useCallback(() => {
    setQuickInput('');
    clearAllFilters();
  }, [clearAllFilters]);

  const handleExportCsv = useCallback(
    (options?: boolean | GridExportOptions) => {
      const { selectedOnly = false, fileName } = normalizeExportOptions(options);
      const exportRows = selectedOnly
        ? table.getSelectedRowModel().rows.map((r) => r.original)
        : table.getPrePaginatedRowModel().rows.map((r) => r.original);
      const visibleCols = getVisibleDataColDefs();
      const csvContent = serializeRowsToCsv(exportRows, visibleCols);
      const blob = new Blob([csvContent], {
        type: 'text/csv;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${fileName ?? slotProps?.toolbar?.csvFileName ?? 'datagrid-export'}.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onExport?.({ format: 'csv', rowCount: exportRows.length, selectedOnly });
    },
    [getVisibleDataColDefs, onExport, slotProps?.toolbar?.csvFileName, table],
  );

  const handleExportXlsx = useCallback(
    async (options?: boolean | GridExportOptions) => {
      const {
        selectedOnly = false,
        fileName,
        sheetName = '订单台账',
      } = normalizeExportOptions(options);
      const exportRows = selectedOnly
        ? table.getSelectedRowModel().rows.map((r) => r.original)
        : table.getPrePaginatedRowModel().rows.map((r) => r.original);
      const visibleCols = getVisibleDataColDefs();
      const { serializeRowsToXlsxBytes } = await import('./core/xlsxExport');
      const bytes = serializeRowsToXlsxBytes(exportRows, visibleCols, sheetName, {
        columnGroupingModel: effectiveHookProps.columnGroupingModel,
        rowSpanning: props.rowSpanning && !pivotMode,
      });
      const blob = new Blob([bytes.buffer as ArrayBuffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      const baseName =
        fileName ??
        slotProps?.toolbar?.excelFileName ??
        slotProps?.toolbar?.csvFileName ??
        'datagrid-export';
      anchor.download = `${baseName}.xlsx`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onExport?.({ format: 'xlsx', rowCount: exportRows.length, selectedOnly });
    },
    [
      effectiveHookProps.columnGroupingModel,
      getVisibleDataColDefs,
      onExport,
      pivotMode,
      props.rowSpanning,
      slotProps?.toolbar?.csvFileName,
      slotProps?.toolbar?.excelFileName,
      table,
    ],
  );

  const handleExportJson = useCallback(
    async (options?: boolean | GridExportOptions) => {
      const { selectedOnly = false, fileName } = normalizeExportOptions(options);
      const exportRows = selectedOnly
        ? table.getSelectedRowModel().rows.map((r) => r.original)
        : table.getPrePaginatedRowModel().rows.map((r) => r.original);
      const visibleCols = getVisibleDataColDefs();
      const { serializeRowsToJson } = await import('./core/xlsxExport');
      const jsonContent = serializeRowsToJson(exportRows, visibleCols);
      const blob = new Blob([jsonContent], {
        type: 'application/json;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${fileName ?? slotProps?.toolbar?.csvFileName ?? 'datagrid-export'}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onExport?.({ format: 'json', rowCount: exportRows.length, selectedOnly });
    },
    [getVisibleDataColDefs, onExport, slotProps?.toolbar?.csvFileName, table],
  );

  const handleOpenColumnMenu = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>, field: string) => {
      setColumnMenuState({ anchorEl: event.currentTarget, field });
    },
    [],
  );

  const handleCloseColumnMenu = useCallback(() => {
    setColumnMenuState({ anchorEl: null, field: null });
  }, []);

  const handleShowColumnsPanel = useCallback(
    (anchorEl?: HTMLElement | null) => {
      const target = resolvePanelOpenTarget({
        panel: 'columns',
        anchorEl,
        toolbarButtonEl: columnsButtonRef.current,
      });
      if (target.mode === 'popover') {
        setFilterAnchor(null);
        setColumnsAnchor(target.anchorEl);
      } else {
        setColumnsAnchor(null);
        setFilterAnchor(null);
        setChartsPanelOpen(false);
        setActiveSidebarPanel('columns');
      }
    },
    [setActiveSidebarPanel, setChartsPanelOpen],
  );

  const handleHideColumnsPanel = useCallback(() => {
    setColumnsAnchor(null);
    if (activeSidebarPanelRef.current === 'columns') {
      setActiveSidebarPanel(null);
    }
  }, [setActiveSidebarPanel]);

  const handleShowFilterPanel = useCallback(
    (targetColumnField?: string, anchorEl?: HTMLElement | null) => {
      if (targetColumnField) {
        addFilterForColumn(targetColumnField);
      }
      const target = resolvePanelOpenTarget({
        panel: 'filters',
        anchorEl,
        toolbarButtonEl: filterButtonRef.current,
      });
      if (target.mode === 'popover') {
        setColumnsAnchor(null);
        setFilterAnchor(target.anchorEl);
      } else {
        setColumnsAnchor(null);
        setFilterAnchor(null);
        setChartsPanelOpen(false);
        setActiveSidebarPanel('filters');
      }
    },
    [addFilterForColumn, setActiveSidebarPanel, setChartsPanelOpen],
  );

  const handleHideFilterPanel = useCallback(() => {
    setFilterAnchor(null);
    if (activeSidebarPanelRef.current === 'filters') {
      setActiveSidebarPanel(null);
    }
  }, [setActiveSidebarPanel]);

  const handleShowPreferences = useCallback(
    (panel: GridSidebarPanel, anchorEl?: HTMLElement | null) => {
      if (panel === 'columns') {
        handleShowColumnsPanel(anchorEl);
      } else if (panel === 'filters') {
        handleShowFilterPanel(undefined, anchorEl);
      } else {
        setColumnsAnchor(null);
        setFilterAnchor(null);
        setChartsPanelOpen(false);
        setActiveSidebarPanel('pivot');
      }
    },
    [
      handleShowColumnsPanel,
      handleShowFilterPanel,
      setActiveSidebarPanel,
      setChartsPanelOpen,
    ],
  );

  const handleHidePreferences = useCallback(() => {
    setColumnsAnchor(null);
    setFilterAnchor(null);
    setActiveSidebarPanel(null);
  }, [setActiveSidebarPanel]);

  const handleFilterFromMenu = useCallback(
    (field: string) => {
      handleShowFilterPanel(field);
    },
    [handleShowFilterPanel],
  );

  // Compute total left/right pinned widths so keyboard navigation auto-scrolls clear of pinned columns
  const visibleLeafColumns = table.getVisibleLeafColumns();
  let pinnedLeftTotalWidth = 0;
  let pinnedRightTotalWidth = 0;
  for (const col of visibleLeafColumns) {
    const info = pinnedLayout[col.id];
    if (info?.side === 'left') pinnedLeftTotalWidth += col.getSize();
    if (info?.side === 'right') pinnedRightTotalWidth += col.getSize();
  }

  const focusCellAt = useCallback(
    (rowIdx: number, colIdx: number) => {
      const container = scrollerRef.current;
      if (!container) return;
      const target = container.querySelector<HTMLElement>(
        `[data-row-index="${rowIdx}"][data-col-index="${colIdx}"]`,
      );
      if (!target) return;

      target.focus({ preventScroll: true });

      const field = target.getAttribute('data-field');
      const isPinnedTarget = field ? pinnedLayout[field]?.side !== false : false;
      const containerRect = container.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();

      // Horizontal auto-scroll avoiding pinned left/right overlays
      if (!isPinnedTarget) {
        const visibleLeftEdge = containerRect.left + pinnedLeftTotalWidth;
        const visibleRightEdge = containerRect.right - pinnedRightTotalWidth;
        if (targetRect.left < visibleLeftEdge) {
          container.scrollLeft -= visibleLeftEdge - targetRect.left + 4;
        } else if (targetRect.right > visibleRightEdge) {
          container.scrollLeft += targetRect.right - visibleRightEdge + 4;
        }
      }

      // Vertical auto-scroll avoiding sticky column headers (+ group headers + header filter row + top pinned rows + bottom aggregation/pinned rows)
      const topPinnedHeight =
        (effectivePinnedRows?.top?.length ?? 0) * densityMetrics.rowHeight;
      const visibleTopEdge =
        containerRect.top + stickyHeaderTotalHeight + topPinnedHeight;
      const visibleBottomEdge =
        containerRect.bottom - bottomPinnedHeight - aggregationRowHeight;
      if (targetRect.top < visibleTopEdge) {
        container.scrollTop -= visibleTopEdge - targetRect.top + 4;
      } else if (targetRect.bottom > visibleBottomEdge) {
        container.scrollTop += targetRect.bottom - visibleBottomEdge + 4;
      }
    },
    [
      aggregationRowHeight,
      bottomPinnedHeight,
      densityMetrics.rowHeight,
      effectivePinnedRows?.top?.length,
      pinnedLayout,
      pinnedLeftTotalWidth,
      pinnedRightTotalWidth,
      stickyHeaderTotalHeight,
    ],
  );

  const displayRows = table.getRowModel().rows;
  const headerGroups = table.getHeaderGroups();
  const totalWidth = table.getTotalSize();

  // Exact visual leaf column order ([startPinned, center, endPinned]) matching
  // `headerGroups[0].headers` and `row.getVisibleCells()` 1-to-1 even when columns
  // are dynamically appended or pinned out of `columnOrder` sequence.
  const visualLeafColumns = useMemo(
    () =>
      headerGroups[0]?.headers.map((h) => h.column) ?? visibleLeafColumns,
    [headerGroups, visibleLeafColumns],
  );

  // Map rowId -> TanStack Row for Tree Data, Row Grouping, and Viewport Lazy Loading
  const prePaginatedRows = table.getPrePaginatedRowModel().rows;
  const rowByIdMap = useMemo(() => {
    const map = new Map<string, Row<DataGridFeatures, R>>();
    if (!hasHierarchy && !isViewportLazy) return map;
    for (const r of prePaginatedRows) {
      map.set(r.id, r);
    }
    return map;
  }, [hasHierarchy, isViewportLazy, prePaginatedRows]);

  // Unified list of renderable entries (flat rows, tree groups, or viewport lazy skeletons)
  type RenderEntry =
    | { kind: 'data'; row: Row<DataGridFeatures, R>; treeNode?: TreeFlatRow<R> }
    | { kind: 'tree-group'; treeNode: TreeFlatRow<R> }
    | { kind: 'lazy-skeleton'; absIndex: number };

  const allRenderEntries = useMemo<RenderEntry[]>(() => {
    if (hasHierarchy && treeFlatRows) {
      const entries: RenderEntry[] = [];
      for (const node of treeFlatRows) {
        if (node.isGroup) {
          entries.push({ kind: 'tree-group', treeNode: node });
        } else {
          const matchedRow = rowByIdMap.get(String(node.rowId));
          if (matchedRow) {
            entries.push({ kind: 'data', row: matchedRow, treeNode: node });
          }
        }
      }
      return entries;
    }
    return displayRows.map((row) => ({ kind: 'data', row }));
  }, [displayRows, hasHierarchy, rowByIdMap, treeFlatRows]);

  // Matrix projections for Excel range statistics, range copy, paste & autofill
  const renderRowsForMatrix = useMemo<Array<R | null>>(
    () => allRenderEntries.map((e) => (e.kind === 'data' ? e.row.original : null)),
    [allRenderEntries],
  );
  const orderedVisibleDataRowIds = useMemo<string[]>(
    () =>
      allRenderEntries
        .filter(
          (e): e is Extract<RenderEntry, { kind: 'data' }> =>
            e.kind === 'data' && e.row.getCanSelect(),
        )
        .map((e) => e.row.id),
    [allRenderEntries],
  );
  const visibleColDefsForMatrix = useMemo<Array<GridColDef<R> | undefined>>(
    () =>
      visualLeafColumns.map(
        (c) => (c.columnDef.meta as ColumnMetaExt<R> | undefined)?.colDef,
      ),
    [visualLeafColumns],
  );

  const canEditRowCell = useCallback(
    (
      row: R,
      colDef: GridColDef<R>,
      rowIdOverride?: GridRowId,
    ): boolean => {
      if (!colDef.editable || colDef.type === 'actions') return false;
      if (
        isServerTreeMode &&
        Boolean((row as Record<string, unknown>).__isServerTreeGroup)
      ) {
        return false;
      }
      if (!isCellEditable) return true;
      const rowId = rowIdOverride ?? resolveCanonicalRowId(row);
      return isCellEditable({
        id: rowId,
        field: colDef.field,
        value: resolveCellValue(row, colDef),
        row,
        colDef,
      });
    },
    [isCellEditable, isServerTreeMode, resolveCanonicalRowId],
  );

  const commitAutoFill = useCallback(
    async (sourceRange: GridCellRange, targetRange: GridCellRange) => {
      if (!processRowUpdate || pivotMode) return;
      const { updates, updatedCells } = computeAutoFillUpdates(
        renderRowsForMatrix,
        visibleColDefsForMatrix,
        sourceRange,
        targetRange,
        canEditRowCell,
        resolveCanonicalRowId,
      );
      if (updates.length === 0 || updatedCells === 0) return;

      const appliedChanges: GridEditHistoryChange<R>[] = [];
      for (const item of updates) {
        try {
          const confirmed = await processRowUpdate(item.nextRow, item.oldRow);
          appliedChanges.push({
            oldRow: item.oldRow,
            newRow: confirmed ?? item.nextRow,
          });
        } catch (err) {
          onProcessRowUpdateError?.(err);
        }
      }
      if (appliedChanges.length > 0) {
        recordEditBatch(`智能填充 ${appliedChanges.length} 行`, appliedChanges);
        setCellRange(targetRange);
        onCellAutoFill?.({ updatedRows: appliedChanges.length, updatedCells });
      }
    },
    [
      canEditRowCell,
      onCellAutoFill,
      onProcessRowUpdateError,
      pivotMode,
      processRowUpdate,
      recordEditBatch,
      renderRowsForMatrix,
      resolveCanonicalRowId,
      visibleColDefsForMatrix,
    ],
  );
  commitAutoFillRef.current = commitAutoFill;

  const normalizedCellRange = useMemo(
    () => (cellRange ? normalizeCellRange(cellRange) : null),
    [cellRange],
  );
  const normalizedFillPreviewRange = useMemo(
    () => (fillPreviewRange ? normalizeCellRange(fillPreviewRange) : null),
    [fillPreviewRange],
  );

  const isMultiCellRange = Boolean(
    effectiveCellSelection &&
      cellRange &&
      (cellRange.start.rowIndex !== cellRange.end.rowIndex ||
        cellRange.start.colIndex !== cellRange.end.colIndex),
  );

  const cellRangeStats = useMemo(() => {
    if (!effectiveCellSelection || !cellRange) return null;
    return computeCellRangeStats(
      renderRowsForMatrix,
      visibleColDefsForMatrix,
      cellRange,
    );
  }, [
    cellRange,
    effectiveCellSelection,
    renderRowsForMatrix,
    visibleColDefsForMatrix,
  ]);

  const hasDynamicRowHeight = Boolean(getRowHeight) && !pivotMode;
  const effectiveRowSpanning =
    rowSpanning &&
    !pivotMode &&
    !hasHierarchy &&
    editMode !== 'row' &&
    !hasDynamicRowHeight;

  const totalRenderedRows = isViewportLazy
    ? lazyTotalCount
    : allRenderEntries.length;
  const shouldVirtualize = isViewportLazy
    ? !disableVirtualization && !autoHeight && lazyTotalCount > 0
    : !disableVirtualization &&
      !autoHeight &&
      totalRenderedRows > virtualizeThreshold &&
      expandedRowIds.length === 0 &&
      !effectiveRowSpanning &&
      !hasDynamicRowHeight;
  shouldVirtualizeRef.current = shouldVirtualize;
  rowHeightRef.current = densityMetrics.rowHeight;
  const effectiveBodyViewportHeight = Math.max(
    180,
    scrollMetrics.viewportHeight -
      stickyHeaderTotalHeight -
      bottomPinnedHeight -
      aggregationRowHeight,
  );

  // Official MUI X autoPageSize: dynamically fit pageSize to available grid viewport height
  useEffect(() => {
    if (
      !autoPageSize ||
      !effectivePagination ||
      autoHeight ||
      hasHierarchy ||
      isViewportLazy
    ) {
      return;
    }
    const nextSize = computeAutoPageSize(
      effectiveBodyViewportHeight,
      densityMetrics.rowHeight,
    );
    if (nextSize !== table.state.pagination.pageSize) {
      table.setPageSize(nextSize);
    }
  }, [
    autoHeight,
    autoPageSize,
    densityMetrics.rowHeight,
    effectiveBodyViewportHeight,
    effectivePagination,
    hasHierarchy,
    isViewportLazy,
    table,
  ]);

  const virtualWindow = shouldVirtualize
    ? computeVirtualRowWindow({
        totalRows: totalRenderedRows,
        scrollTop: scrollMetrics.scrollTop,
        viewportHeight: effectiveBodyViewportHeight,
        rowHeight: densityMetrics.rowHeight,
        overscan: 6,
      })
    : {
        startIndex: 0,
        endIndex: totalRenderedRows,
        topSpacerHeight: 0,
        bottomSpacerHeight: 0,
      };

  // Trigger chunked DataSource fetches for any uncached rows in the active virtual viewport
  useEffect(() => {
    const getRowsFn = dataSourceGetRowsRef.current;
    if (!isViewportLazy || !getRowsFn || lazyTotalCount <= 0) return;

    const visibleEnd = Math.max(
      virtualWindow.startIndex,
      virtualWindow.endIndex - 1,
    );

    // Abort in-flight lazy chunk requests that have scrolled completely out of the active viewport + buffer
    for (const [reqKey, entry] of lazyChunkControllersRef.current.entries()) {
      if (
        isChunkSpanOutsideViewport({
          chunkStart: entry.chunkStart,
          chunkEnd: entry.chunkEnd,
          viewportStartIndex: virtualWindow.startIndex,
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
      startIndex: virtualWindow.startIndex,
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
          if (typeof res.rowCount === 'number' && res.rowCount !== lazyTotalCount) {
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
    lazyRowMap,
    lazyTotalCount,
    onDataSourceErrorRef,
    stableFilterModel,
    stableSortModel,
    virtualWindow.endIndex,
    virtualWindow.startIndex,
  ]);

  const visibleRenderEntries = useMemo<RenderEntry[]>(() => {
    if (isViewportLazy) {
      const entries: RenderEntry[] = [];
      for (
        let absIdx = virtualWindow.startIndex;
        absIdx < virtualWindow.endIndex;
        absIdx += 1
      ) {
        const loadedRow = lazyRowMap.get(absIdx);
        if (loadedRow) {
          const rid = String(
            resolveRowId(loadedRow, absIdx, effectiveGetRowId),
          );
          const matched = rowByIdMap.get(rid);
          if (matched) {
            entries.push({ kind: 'data', row: matched });
            continue;
          }
        }
        entries.push({ kind: 'lazy-skeleton', absIndex: absIdx });
      }
      return entries;
    }
    return allRenderEntries.slice(
      virtualWindow.startIndex,
      virtualWindow.endIndex,
    );
  }, [
    allRenderEntries,
    effectiveGetRowId,
    isViewportLazy,
    lazyRowMap,
    rowByIdMap,
    virtualWindow.endIndex,
    virtualWindow.startIndex,
  ]);

  // Official MUI X Pro Horizontal Column Virtualization (pinned left/right preserved)
  const hasAnyColSpan = useMemo(
    () => effectiveColumns.some((c) => Boolean(c.colSpan)),
    [effectiveColumns],
  );
  const shouldVirtualizeColumns =
    !disableVirtualization &&
    !pivotMode &&
    columnGroupHeaderRows.length === 0 &&
    !hasAnyColSpan &&
    visualLeafColumns.length >= columnVirtualizeThreshold;
  shouldVirtualizeColumnsRef.current = shouldVirtualizeColumns;
  const firstDataColId = useMemo(
    () => effectiveColumns.find((c) => c.type !== 'actions')?.field,
    [effectiveColumns],
  );

  const columnWindow = useMemo(
    () =>
      computeVirtualColumnWindow({
        columns: visualLeafColumns.map((col) => ({
          id: col.id,
          width: col.getSize(),
          pinnedSide: pinnedLayout[col.id]?.side ?? false,
        })),
        scrollLeft: scrollMetrics.scrollLeft,
        viewportWidth,
        columnBufferPx,
        enabled: shouldVirtualizeColumns,
      }),
    [
      columnBufferPx,
      pinnedLayout,
      scrollMetrics.scrollLeft,
      shouldVirtualizeColumns,
      viewportWidth,
      visualLeafColumns,
    ],
  );

  // Clamp horizontal scroll offset cleanly whenever total grid width shrinks (e.g. leaving wide-column mode)
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxScrollLeft = Math.max(0, el.scrollWidth - el.clientWidth);
    if (el.scrollLeft > maxScrollLeft) {
      el.scrollLeft = maxScrollLeft;
      setScrollMetrics((prev) =>
        prev.scrollLeft === maxScrollLeft
          ? prev
          : { ...prev, scrollLeft: maxScrollLeft },
      );
    }
  }, [totalWidth, viewportWidth]);

  // Reset vertical scroll position cleanly when switching view modes (table / listView / lazyLoading)
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    if (el.scrollTop !== 0) {
      el.scrollTop = 0;
      setScrollMetrics((prev) =>
        prev.scrollTop === 0 ? prev : { ...prev, scrollTop: 0 },
      );
    }
  }, [effectiveListView, isViewportLazy]);

  // Official MUI X rowSpanning map over rendered rows
  const rowSpanMatrix = useMemo(
    () =>
      computeRowSpanMatrix(
        renderRowsForMatrix,
        visibleColDefsForMatrix,
        effectiveRowSpanning,
      ),
    [effectiveRowSpanning, renderRowsForMatrix, visibleColDefsForMatrix],
  );

  // Charts Integration: active cross-filter item & context-preserving chart rows
  const activeChartCrossFilter = useMemo(() => {
    if (pivotMode || !chartModel.dimensionField) return null;
    const item = filterModel.items.find(
      (f) =>
        f.field === chartModel.dimensionField &&
        (f.operator === 'is' || f.operator === 'equals') &&
        f.value !== undefined &&
        f.value !== null &&
        !Array.isArray(f.value) &&
        String(f.value).trim() !== '',
    );
    return item ?? null;
  }, [chartModel.dimensionField, filterModel.items, pivotMode]);

  const chartRows = useMemo<R[]>(() => {
    if (pivotMode) return rows;
    if (!activeChartCrossFilter) return filteredRows;
    const peerFilterModel = {
      ...filterModel,
      items: filterModel.items.filter(
        (f) => f.id !== activeChartCrossFilter.id,
      ),
    };
    const predicate = createRowFilterPredicate(peerFilterModel, columns);
    return rows.filter(predicate);
  }, [activeChartCrossFilter, columns, filterModel, filteredRows, pivotMode, rows]);

  const effectiveColumnByFieldMap = useMemo(() => {
    const map = new Map<string, GridColDef<R>>();
    for (const col of effectiveColumns) {
      map.set(col.field, col);
    }
    return map;
  }, [effectiveColumns]);

  // Publish lifecycle events to apiRef.current.subscribeEvent listeners (StrictMode-safe mount skip, zero JSON.stringify)
  const prevEventStateRef = useRef<{
    sort?: typeof stableSortModel;
    filter?: typeof stableFilterModel;
    paginationPage?: number;
    paginationPageSize?: number;
    selection?: GridRowId[];
    density?: string;
    colVis?: typeof columnVisibility;
    editHistoryPast?: number;
    editHistoryFuture?: number;
    sidebar?: GridSidebarPanel | null | undefined;
    sidebarInitialized?: boolean;
    charts?: boolean;
  }>({});
  const stableSelectedIds = useStableValue(selectedIds, areShallowArraysEqual);
  const stableColumnVisibility = useStableValue(
    columnVisibility,
    areShallowRecordsEqual,
  );

  useEffect(() => {
    if (!apiRef) return;
    if (prevEventStateRef.current.sort === undefined) {
      prevEventStateRef.current.sort = stableSortModel;
      return;
    }
    if (!areSortModelsEqual(prevEventStateRef.current.sort, stableSortModel)) {
      prevEventStateRef.current.sort = stableSortModel;
      eventBusRef.current.publish('sortModelChange', stableSortModel);
    }
  }, [apiRef, stableSortModel]);
  useEffect(() => {
    if (!apiRef) return;
    if (prevEventStateRef.current.filter === undefined) {
      prevEventStateRef.current.filter = stableFilterModel;
      return;
    }
    if (
      !areFilterModelsEqual(prevEventStateRef.current.filter, stableFilterModel)
    ) {
      prevEventStateRef.current.filter = stableFilterModel;
      eventBusRef.current.publish('filterModelChange', stableFilterModel);
    }
  }, [apiRef, stableFilterModel]);
  useEffect(() => {
    if (!apiRef) return;
    if (prevEventStateRef.current.paginationPage === undefined) {
      prevEventStateRef.current.paginationPage = paginationModel.page;
      prevEventStateRef.current.paginationPageSize = paginationModel.pageSize;
      return;
    }
    if (
      prevEventStateRef.current.paginationPage !== paginationModel.page ||
      prevEventStateRef.current.paginationPageSize !== paginationModel.pageSize
    ) {
      prevEventStateRef.current.paginationPage = paginationModel.page;
      prevEventStateRef.current.paginationPageSize = paginationModel.pageSize;
      eventBusRef.current.publish('paginationModelChange', {
        page: paginationModel.page,
        pageSize: paginationModel.pageSize,
      });
    }
  }, [apiRef, paginationModel.page, paginationModel.pageSize]);
  useEffect(() => {
    if (!apiRef) return;
    if (prevEventStateRef.current.selection === undefined) {
      prevEventStateRef.current.selection = stableSelectedIds;
      return;
    }
    if (
      !areShallowArraysEqual(
        prevEventStateRef.current.selection,
        stableSelectedIds,
      )
    ) {
      prevEventStateRef.current.selection = stableSelectedIds;
      eventBusRef.current.publish('rowSelectionChange', stableSelectedIds);
    }
  }, [apiRef, stableSelectedIds]);
  useEffect(() => {
    if (!apiRef) return;
    if (prevEventStateRef.current.density === undefined) {
      prevEventStateRef.current.density = density;
      return;
    }
    if (prevEventStateRef.current.density !== density) {
      prevEventStateRef.current.density = density;
      eventBusRef.current.publish('densityChange', density);
    }
  }, [apiRef, density]);
  useEffect(() => {
    if (!apiRef) return;
    if (prevEventStateRef.current.colVis === undefined) {
      prevEventStateRef.current.colVis = stableColumnVisibility;
      return;
    }
    if (
      !areShallowRecordsEqual(
        prevEventStateRef.current.colVis,
        stableColumnVisibility,
      )
    ) {
      prevEventStateRef.current.colVis = stableColumnVisibility;
      eventBusRef.current.publish(
        'columnVisibilityModelChange',
        stableColumnVisibility,
      );
    }
  }, [apiRef, stableColumnVisibility]);
  useEffect(() => {
    if (!apiRef) return;
    if (prevEventStateRef.current.editHistoryPast === undefined) {
      prevEventStateRef.current.editHistoryPast = editHistory.past.length;
      prevEventStateRef.current.editHistoryFuture = editHistory.future.length;
      return;
    }
    if (
      prevEventStateRef.current.editHistoryPast !== editHistory.past.length ||
      prevEventStateRef.current.editHistoryFuture !== editHistory.future.length
    ) {
      prevEventStateRef.current.editHistoryPast = editHistory.past.length;
      prevEventStateRef.current.editHistoryFuture = editHistory.future.length;
      eventBusRef.current.publish('editHistoryChange', {
        canUndo: editHistory.past.length > 0,
        canRedo: editHistory.future.length > 0,
        pastCount: editHistory.past.length,
        futureCount: editHistory.future.length,
      });
    }
  }, [apiRef, editHistory.future.length, editHistory.past.length]);
  useEffect(() => {
    if (!apiRef) return;
    if (!prevEventStateRef.current.sidebarInitialized) {
      prevEventStateRef.current.sidebarInitialized = true;
      prevEventStateRef.current.sidebar = activeSidebarPanel;
      return;
    }
    if (prevEventStateRef.current.sidebar !== activeSidebarPanel) {
      prevEventStateRef.current.sidebar = activeSidebarPanel;
      eventBusRef.current.publish('sidebarPanelChange', activeSidebarPanel);
    }
  }, [apiRef, activeSidebarPanel]);
  useEffect(() => {
    if (!apiRef) return;
    if (prevEventStateRef.current.charts === undefined) {
      prevEventStateRef.current.charts = chartsPanelOpen;
      return;
    }
    if (prevEventStateRef.current.charts !== chartsPanelOpen) {
      prevEventStateRef.current.charts = chartsPanelOpen;
      eventBusRef.current.publish('chartsPanelOpenChange', chartsPanelOpen);
    }
  }, [apiRef, chartsPanelOpen]);

  const toggleChartsPanelSafe = useCallback(() => {
    const next = !chartsPanelOpenRef.current;
    if (next) {
      setActiveSidebarPanel(null);
    }
    setChartsPanelOpen(next);
  }, [setActiveSidebarPanel, setChartsPanelOpen]);

  // Official MUI X imperative apiRef population
  useEffect(() => {
    if (!apiRef) return;
    apiRef.current = {
      // State persistence
      exportState,
      restoreState,

      // Rows (O(1) cached lookup via getOrBuildRowByIdMap)
      getRow: (id) => getOrBuildRowByIdMap().get(String(id)) ?? null,
      getAllRowIds: () =>
        effectiveSourceRows.map((row, idx) =>
          resolveRowId(
            row,
            lazyHydratedIndices && idx < lazyHydratedIndices.length
              ? lazyHydratedIndices[idx]
              : idx,
            effectiveGetRowId,
          ),
        ),
      getRowsCount: () =>
        typeof effectiveRowCount === 'number'
          ? effectiveRowCount
          : effectiveSourceRows.length,
      getSelectedRows: () =>
        table.getSelectedRowModel().rows.map((r) => r.original),
      setRowSelectionModel,
      selectRow,
      updateRows: (updates) => {
        if (!updates.length) return;
        if (isViewportLazy) {
          setLazyRowMap((prev) => {
            const next = new Map(prev);
            const deleteIds = new Set<string>();
            const patchById = new Map<string, (typeof updates)[number]>();
            for (const u of updates) {
              const k = String(u.id);
              if (u._action === 'delete') {
                deleteIds.add(k);
                patchById.delete(k);
              } else {
                deleteIds.delete(k);
                const existing = patchById.get(k);
                patchById.set(k, existing ? { ...existing, ...u } : u);
              }
            }
            for (const [absIdx, item] of prev.entries()) {
              const k = String(resolveRowId(item, absIdx, effectiveGetRowId));
              if (deleteIds.has(k)) {
                next.delete(absIdx);
              } else {
                const patch = patchById.get(k);
                if (patch) {
                  const cleanPatch: Record<string, unknown> = { ...patch };
                  delete cleanPatch._action;
                  next.set(absIdx, { ...item, ...cleanPatch } as R);
                }
              }
            }
            return next;
          });
          eventBusRef.current.publish('rowsUpdate', updates);
          return;
        }
        const nextRows = applyRowUpdates(
          effectiveSourceRows,
          updates,
          (r, idx) => resolveRowId(r, idx, effectiveGetRowId),
        );
        if (hasDataSource) {
          setDsRows(nextRows);
        } else if (onRowsUpdate) {
          onRowsUpdate(nextRows);
        } else {
          setInternalRowOverride({ baseRows: rows, rows: nextRows });
        }
        eventBusRef.current.publish('rowsUpdate', updates);
      },

      // Columns (O(1) lookup via effectiveColumnByFieldMap)
      getColumn: (field) => effectiveColumnByFieldMap.get(field) ?? null,
      getAllColumns: () => [...effectiveColumns],
      getVisibleColumns: () => getVisibleDataColDefs(),
      setColumnVisibility: setColumnVisibilityField,
      setColumnVisibilityModel,
      setColumnWidth,
      pinColumn,
      autosizeColumns: autosizeAllColumns,

      // Sorting, Filtering, Pagination, Grouping, Aggregation, Density
      setFilterModel,
      setQuickFilterValues,
      setSortModel,
      getSortModel: () => sortModel,
      setPage: (page) => table.setPageIndex(Math.max(0, page)),
      setPageSize: (pageSize) => table.setPageSize(Math.max(1, pageSize)),
      setPaginationModel,
      setDensity,
      setRowGroupingModel,
      setAggregationModel,

      // Panels & Preferences (supports external button anchoring + headless sidebar fallback)
      showFilterPanel: handleShowFilterPanel,
      hideFilterPanel: handleHideFilterPanel,
      showColumnsPanel: handleShowColumnsPanel,
      hideColumnsPanel: handleHideColumnsPanel,
      showPreferences: handleShowPreferences,
      hidePreferences: handleHidePreferences,
      setSidebarPanel: (panel) => {
        if (panel) {
          setColumnsAnchor(null);
          setFilterAnchor(null);
          setChartsPanelOpen(false);
        }
        setActiveSidebarPanel(panel);
      },
      setChartsPanelOpen: (open) => {
        if (open) {
          setActiveSidebarPanel(null);
        }
        setChartsPanelOpen(open);
      },
      toggleChartsPanel: toggleChartsPanelSafe,

      // Export & Print
      exportDataAsCsv: (options) => handleExportCsv(options),
      exportDataAsExcel: (options) => {
        void handleExportXlsx(options);
      },
      exportDataAsJson: (options) => {
        void handleExportJson(options);
      },
      exportDataAsPrint: () => setPrintPreviewOpen(true),

      // Edit History (Undo / Redo)
      undo: handleUndo,
      redo: handleRedo,
      getEditHistoryState: () => ({
        canUndo: editHistoryRef.current.past.length > 0,
        canRedo: editHistoryRef.current.future.length > 0,
        pastCount: editHistoryRef.current.past.length,
        futureCount: editHistoryRef.current.future.length,
      }),

      // Scrolling, Focus & Editing
      scrollToIndexes: ({ rowIndex, colIndex }) => {
        const el = scrollerRef.current;
        if (!el) return;
        if (typeof rowIndex === 'number') {
          const clampedRow = Math.max(
            0,
            Math.min(Math.max(0, totalRenderedRows - 1), rowIndex),
          );
          el.scrollTop = Math.max(0, clampedRow * densityMetrics.rowHeight);
        }
        if (typeof rowIndex === 'number' && typeof colIndex === 'number') {
          requestAnimationFrame(() => focusCellAt(rowIndex, colIndex));
        }
      },
      setCellFocus: (id, field) => {
        const key = String(id);
        const rowIndex = allRenderEntries.findIndex(
          (entry) => entry.kind === 'data' && entry.row.id === key,
        );
        const colIndex = visualLeafColumns.findIndex((c) => c.id === field);
        if (rowIndex !== -1 && colIndex !== -1) {
          focusCellAt(rowIndex, colIndex);
        }
      },
      startCellEditMode: ({ id, field }) => {
        setEditingCell({ rowId: String(id), field });
        eventBusRef.current.publish('cellEditStart', { id, field });
      },
      stopCellEditMode: ({ id, field, ignoreModifications }) => {
        setEditingCell((prev) =>
          prev && prev.rowId === String(id) && prev.field === field
            ? null
            : prev,
        );
        eventBusRef.current.publish('cellEditStop', {
          id,
          field,
          ignoreModifications: Boolean(ignoreModifications),
        });
      },
      startRowEditMode: ({ id, fieldToFocus }) => {
        const key = String(id);
        const target = displayRows.find((r) => r.id === key);
        if (!target) return;
        const resolvedId = idLookup.get(target.id) ?? id;
        const focusField =
          fieldToFocus ??
          effectiveColumns.find((c) =>
            canEditRowCell(target.original, c, resolvedId),
          )?.field ??
          '';
        if (focusField) {
          startRowEditRef.current(target.original, resolvedId, focusField);
        }
      },
      stopRowEditMode: ({ id, ignoreModifications }) => {
        if (ignoreModifications) {
          setEditingRow((prev) =>
            prev && String(prev.rowId) === String(id) ? null : prev,
          );
          return;
        }
        const key = String(id);
        const target = displayRows.find((r) => r.id === key);
        if (target) {
          const resolvedId = idLookup.get(target.id) ?? id;
          void commitRowEditRef.current(
            target.original,
            undefined,
            undefined,
            undefined,
            'stay',
            resolvedId,
          );
        } else {
          setEditingRow(null);
        }
      },

      // Events
      subscribeEvent: (event, handler) =>
        eventBusRef.current.subscribe(event, handler),
      publishEvent: (event, params) =>
        eventBusRef.current.publish(event, params),

      // Server DataSource
      dataSource: {
        fetchRows: () => {
          activeDataSourceCache?.clear();
          setDsRetryTick((t) => t + 1);
        },
        clearCache: () => {
          activeDataSourceCache?.clear();
        },
      },
    };
    return () => {
      apiRef.current = null;
    };
  }, [
    activeDataSourceCache,
    allRenderEntries,
    apiRef,
    autosizeAllColumns,
    canEditRowCell,
    densityMetrics.rowHeight,
    displayRows,
    effectiveColumnByFieldMap,
    effectiveColumns,
    effectiveGetRowId,
    effectiveRowCount,
    effectiveSourceRows,
    exportState,
    focusCellAt,
    getOrBuildRowByIdMap,
    getVisibleDataColDefs,
    handleExportCsv,
    handleExportJson,
    handleExportXlsx,
    handleHideColumnsPanel,
    handleHideFilterPanel,
    handleHidePreferences,
    handleRedo,
    handleShowColumnsPanel,
    handleShowFilterPanel,
    handleShowPreferences,
    handleUndo,
    hasDataSource,
    idLookup,
    isViewportLazy,
    lazyHydratedIndices,
    onRowsUpdate,
    pinColumn,
    restoreState,
    rows,
    selectRow,
    setActiveSidebarPanel,
    setAggregationModel,
    setChartsPanelOpen,
    setColumnVisibilityField,
    setColumnVisibilityModel,
    setColumnWidth,
    setDensity,
    setFilterModel,
    setPaginationModel,
    setQuickFilterValues,
    setRowGroupingModel,
    setRowSelectionModel,
    setSortModel,
    sortModel,
    table,
    toggleChartsPanelSafe,
    totalRenderedRows,
    visualLeafColumns,
  ]);

  // Official MUI X Premium Delete/Backspace bulk cell range clear with Undo/Redo support
  const handleClearCellRange = useCallback(async () => {
    if (!effectiveCellSelection || !cellRange || !processRowUpdate || pivotMode) {
      return;
    }
    const { updates, updatedCells } = buildCellRangeClearUpdates(
      renderRowsForMatrix,
      visibleColDefsForMatrix,
      cellRange,
      canEditRowCell,
      resolveCanonicalRowId,
    );
    if (updates.length === 0 || updatedCells === 0) return;

    const appliedChanges: GridEditHistoryChange<R>[] = [];
    for (const item of updates) {
      try {
        const confirmed = await processRowUpdate(item.nextRow, item.oldRow);
        appliedChanges.push({
          oldRow: item.oldRow,
          newRow: confirmed ?? item.nextRow,
        });
      } catch (err) {
        onProcessRowUpdateError?.(err);
      }
    }
    if (appliedChanges.length > 0) {
      recordEditBatch(`清空选区 (${updatedCells} 格)`, appliedChanges);
      onClipboardClear?.({
        updatedRows: appliedChanges.length,
        updatedCells,
      });
    }
  }, [
    canEditRowCell,
    cellRange,
    effectiveCellSelection,
    onClipboardClear,
    onProcessRowUpdateError,
    pivotMode,
    processRowUpdate,
    recordEditBatch,
    renderRowsForMatrix,
    resolveCanonicalRowId,
    visibleColDefsForMatrix,
  ]);

  // Official MUI X Excel-compatible Ctrl+C / Ctrl+Z / Ctrl+Y / Delete keyboard handler
  const handleGridClipboardCopy = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'Escape' && cellRange) {
        setCellRange(null);
        return;
      }
      const target = e.target as HTMLElement | null;
      const isInputTarget = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.isContentEditable),
      );
      if (isInputTarget) return;

      if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        effectiveCellSelection &&
        cellRange &&
        processRowUpdate &&
        !pivotMode &&
        !editingCell &&
        !editingRow
      ) {
        e.preventDefault();
        void handleClearCellRange();
        return;
      }

      const lowerKey = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && lowerKey === 'z') {
        if (editHistoryRef.current.past.length > 0 && !pivotMode) {
          e.preventDefault();
          void handleUndo();
        }
        return;
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        (lowerKey === 'y' || (e.shiftKey && lowerKey === 'z'))
      ) {
        if (editHistoryRef.current.future.length > 0 && !pivotMode) {
          e.preventDefault();
          void handleRedo();
        }
        return;
      }

      if (!(e.ctrlKey || e.metaKey) || lowerKey !== 'c') return;

      const writeClipboard = (
        text: string,
        rowCount: number,
        colCount: number,
      ) => {
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
          void navigator.clipboard.writeText(text).catch(() => {});
        }
        onClipboardCopy?.({ rowCount, colCount });
      };

      if (effectiveCellSelection && cellRange && isMultiCellRange) {
        const tsv = serializeCellRangeToTsv(
          renderRowsForMatrix,
          visibleColDefsForMatrix,
          cellRange,
        );
        if (tsv) {
          e.preventDefault();
          const lines = tsv.split('\n');
          const cols = lines[0]?.split('\t').length ?? 1;
          writeClipboard(tsv, lines.length, cols);
          return;
        }
      }

      if (selectedIds.length > 0) {
        const selectedRows = table
          .getSelectedRowModel()
          .rows.map((r) => r.original);
        if (selectedRows.length > 0) {
          e.preventDefault();
          const visibleDataCols = getVisibleDataColDefs();
          const tsv = serializeCellsToTsv(selectedRows, visibleDataCols);
          writeClipboard(tsv, selectedRows.length, visibleDataCols.length);
          return;
        }
      }

      const cellEl = target?.closest<HTMLElement>('[role="gridcell"]');
      if (cellEl) {
        const copyVal =
          cellEl.getAttribute('data-copy-value') ??
          cellEl.textContent?.trim() ??
          '';
        if (copyVal) {
          e.preventDefault();
          writeClipboard(copyVal, 1, 1);
        }
      }
    },
    [
      cellRange,
      editingCell,
      editingRow,
      effectiveCellSelection,
      getVisibleDataColDefs,
      handleClearCellRange,
      handleRedo,
      handleUndo,
      isMultiCellRange,
      onClipboardCopy,
      pivotMode,
      processRowUpdate,
      renderRowsForMatrix,
      selectedIds.length,
      table,
      visibleColDefsForMatrix,
    ],
  );

  // Official MUI X Excel-compatible Ctrl+V / Cmd+V multi-cell clipboard paste
  const handleGridClipboardPaste = useCallback(
    async (e: React.ClipboardEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (!processRowUpdate || pivotMode) return;
      const rawText = e.clipboardData?.getData('text/plain') ?? '';
      if (!rawText) return;

      let startRowIdx = -1;
      let startColIdx = -1;
      if (effectiveCellSelection && cellRange) {
        const norm = normalizeCellRange(cellRange);
        startRowIdx = norm.minRow;
        startColIdx = norm.minCol;
      } else {
        const cellEl = target?.closest<HTMLElement>('[role="gridcell"]');
        if (cellEl) {
          startRowIdx = Number(cellEl.getAttribute('data-row-index') ?? -1);
          startColIdx = Number(cellEl.getAttribute('data-col-index') ?? -1);
        }
      }
      if (startRowIdx < 0 || startColIdx < 0) return;

      const matrix = splitClipboardPastedText
        ? splitClipboardPastedText(rawText)
        : parseTsvClipboardMatrix(rawText);
      if (matrix.length === 0) return;

      const { updates, updatedCells } = applyClipboardPasteMatrix(
        renderRowsForMatrix,
        visibleColDefsForMatrix,
        startRowIdx,
        startColIdx,
        matrix,
        canEditRowCell,
        processCellPaste,
        resolveCanonicalRowId,
      );
      if (updates.length === 0 || updatedCells === 0) return;

      e.preventDefault();
      const appliedChanges: GridEditHistoryChange<R>[] = [];
      for (const item of updates) {
        try {
          const confirmed = await processRowUpdate(item.nextRow, item.oldRow);
          appliedChanges.push({
            oldRow: item.oldRow,
            newRow: confirmed ?? item.nextRow,
          });
        } catch (err) {
          onProcessRowUpdateError?.(err);
        }
      }
      if (appliedChanges.length > 0) {
        recordEditBatch(`粘贴 ${appliedChanges.length} 行`, appliedChanges);
        onClipboardPaste?.({
          updatedRows: appliedChanges.length,
          updatedCells,
        });
      }
    },
    [
      canEditRowCell,
      cellRange,
      effectiveCellSelection,
      onClipboardPaste,
      onProcessRowUpdateError,
      pivotMode,
      processCellPaste,
      processRowUpdate,
      recordEditBatch,
      renderRowsForMatrix,
      resolveCanonicalRowId,
      splitClipboardPastedText,
      visibleColDefsForMatrix,
    ],
  );

  const handleCommitCellEdit = useCallback(
    async (
      row: R,
      colDef: GridColDef<R>,
      rawNextValue: unknown,
      rowIdx: number,
      colIdx: number,
      totalCols: number,
      nav: EditCommitNavigation,
      rowIdOverride?: GridRowId,
    ) => {
      setEditingCell(null);

      // Move focus like official MUI X DataGrid (Enter -> down, Tab -> next, Shift+Tab -> prev)
      const moveFocus = () => {
        if (nav === 'down') {
          focusCellAt(Math.min(Math.max(0, totalRenderedRows - 1), rowIdx + 1), colIdx);
        } else if (nav === 'next') {
          focusCellAt(rowIdx, Math.min(totalCols - 1, colIdx + 1));
        } else if (nav === 'prev') {
          focusCellAt(rowIdx, Math.max(0, colIdx - 1));
        } else {
          focusCellAt(rowIdx, colIdx);
        }
      };

      const rowId = rowIdOverride ?? resolveCanonicalRowId(row, rowIdx);
      const validation = evaluateEditCellValidation(
        rawNextValue,
        row,
        rowId,
        colDef,
      );
      if (!validation.valid) {
        onProcessRowUpdateError?.(
          new Error(validation.errorMessage ?? '输入值无效'),
        );
        requestAnimationFrame(moveFocus);
        return;
      }

      const oldVal = resolveCellValue(row, colDef);
      if (Object.is(oldVal, validation.value)) {
        requestAnimationFrame(moveFocus);
        return;
      }

      const nextRow = applyValueSetter(row, validation.value, colDef);
      if (processRowUpdate) {
        try {
          const confirmed = await processRowUpdate(nextRow, row);
          recordEditBatch(`编辑「${colDef.headerName ?? colDef.field}」`, [
            { oldRow: row, newRow: confirmed ?? nextRow },
          ]);
        } catch (err) {
          onProcessRowUpdateError?.(err);
        }
      }
      requestAnimationFrame(moveFocus);
    },
    [
      focusCellAt,
      onProcessRowUpdateError,
      processRowUpdate,
      recordEditBatch,
      resolveCanonicalRowId,
      totalRenderedRows,
    ],
  );

  const startRowEdit = useCallback(
    (
      row: R,
      rowId: GridRowId,
      focusField: string,
      initialTypedValue?: string,
    ) => {
      const drafts: Record<string, unknown> = {};
      for (const colDef of effectiveColumns) {
        if (canEditRowCell(row, colDef, rowId)) {
          drafts[colDef.field] =
            colDef.field === focusField && initialTypedValue !== undefined
              ? initialTypedValue
              : resolveCellValue(row, colDef);
        }
      }
      if (Object.keys(drafts).length === 0) return;
      setEditingRow({ rowId, focusField, initialTypedValue, drafts });
    },
    [canEditRowCell, effectiveColumns],
  );

  const commitRowEdit = useCallback(
    async (
      row: R,
      draftsOverride?: Record<string, unknown>,
      rowIdx?: number,
      colIdx?: number,
      nav: EditCommitNavigation = 'stay',
      rowIdOverride?: GridRowId,
    ) => {
      const activeDrafts = draftsOverride ?? editingRow?.drafts;
      const activeEditingRowId = editingRow?.rowId;
      setEditingRow(null);
      if (!activeDrafts) return;

      const rowId =
        rowIdOverride ??
        activeEditingRowId ??
        resolveCanonicalRowId(row, rowIdx ?? 0);
      const merged = validateAndMergeRowEdits(
        row,
        activeDrafts,
        effectiveColumns,
        rowId,
        canEditRowCell,
      );
      if (!merged.valid) {
        onProcessRowUpdateError?.(new Error(merged.error ?? '输入值无效'));
      } else if (merged.changed && processRowUpdate) {
        try {
          const confirmed = await processRowUpdate(merged.nextRow, row);
          recordEditBatch('整行编辑', [
            { oldRow: row, newRow: confirmed ?? merged.nextRow },
          ]);
        } catch (err) {
          onProcessRowUpdateError?.(err);
        }
      }

      if (rowIdx !== undefined && colIdx !== undefined) {
        requestAnimationFrame(() => {
          if (nav === 'down') {
            focusCellAt(
              Math.min(Math.max(0, totalRenderedRows - 1), rowIdx + 1),
              colIdx,
            );
          } else {
            focusCellAt(rowIdx, colIdx);
          }
        });
      }
    },
    [
      canEditRowCell,
      editingRow?.drafts,
      editingRow?.rowId,
      effectiveColumns,
      focusCellAt,
      onProcessRowUpdateError,
      processRowUpdate,
      recordEditBatch,
      resolveCanonicalRowId,
      totalRenderedRows,
    ],
  );

  const startRowEditRef = useLatest(startRowEdit);
  const commitRowEditRef = useLatest(commitRowEdit);
  const editingRowRef = useLatest(editingRow);
  const displayRowsRef = useLatest(displayRows);
  const effectiveColumnsRef = useLatest(effectiveColumns);
  const canEditRowCellRef = useLatest(canEditRowCell);
  const idLookupRef = useLatest(idLookup);

  // Official MUI X controlled `cellModesModel` bidirectional sync (zero JSON.stringify)
  const lastCellModeRef = useRef<{ rowId: string; field: string } | null>(null);
  useEffect(() => {
    if (!cellModesModel) return;
    let foundEdit: { rowId: GridRowId; field: string } | null = null;
    for (const [rid, fields] of Object.entries(cellModesModel)) {
      for (const [field, cfg] of Object.entries(fields ?? {})) {
        if (cfg?.mode === GridCellModes.Edit) {
          foundEdit = { rowId: rid, field };
          break;
        }
      }
      if (foundEdit) break;
    }
    lastCellModeRef.current = foundEdit
      ? { rowId: String(foundEdit.rowId), field: foundEdit.field }
      : null;
    setEditingCell((prev) => {
      if (!foundEdit) return prev ? null : prev;
      if (
        prev &&
        String(prev.rowId) === String(foundEdit.rowId) &&
        prev.field === foundEdit.field
      ) {
        return prev;
      }
      return { rowId: foundEdit.rowId, field: foundEdit.field };
    });
  }, [cellModesModel]);

  const editingCellRowId = editingCell?.rowId;
  const editingCellField = editingCell?.field;
  useEffect(() => {
    const nextPair =
      editingCellRowId !== undefined && editingCellField !== undefined
        ? { rowId: String(editingCellRowId), field: editingCellField }
        : null;
    const prevPair = lastCellModeRef.current;
    const unchanged =
      (prevPair === null && nextPair === null) ||
      (prevPair !== null &&
        nextPair !== null &&
        prevPair.rowId === nextPair.rowId &&
        prevPair.field === nextPair.field);
    if (unchanged) return;
    lastCellModeRef.current = nextPair;
    const nextModel: GridCellModesModel =
      editingCellRowId !== undefined && editingCellField !== undefined
        ? {
            [editingCellRowId]: {
              [editingCellField]: { mode: GridCellModes.Edit },
            },
          }
        : {};
    onCellModesModelChange?.(nextModel);
    eventBusRef.current.publish('cellModesModelChange', nextModel);
  }, [editingCellRowId, editingCellField, onCellModesModelChange]);

  // Official MUI X controlled `rowModesModel` bidirectional sync (zero JSON.stringify)
  const lastRowModeRef = useRef<{ rowId: string; fieldToFocus: string } | null>(
    null,
  );
  useEffect(() => {
    if (!rowModesModel) return;
    let foundEdit: { rowId: GridRowId; fieldToFocus?: string } | null = null;
    let ignoreOnStop = false;
    for (const [rid, cfg] of Object.entries(rowModesModel)) {
      if (cfg?.mode === GridRowModes.Edit) {
        foundEdit = { rowId: rid, fieldToFocus: cfg.fieldToFocus };
        break;
      }
      if (cfg?.mode === GridRowModes.View && cfg.ignoreModifications) {
        ignoreOnStop = true;
      }
    }
    const currentEditingRow = editingRowRef.current;
    const currentDisplayRows = displayRowsRef.current;
    if (!foundEdit) {
      lastRowModeRef.current = null;
      if (currentEditingRow) {
        if (ignoreOnStop) {
          setEditingRow(null);
        } else {
          const target = currentDisplayRows.find(
            (r) => String(r.id) === String(currentEditingRow.rowId),
          );
          if (target) {
            void commitRowEditRef.current(
              target.original,
              undefined,
              undefined,
              undefined,
              'stay',
              currentEditingRow.rowId,
            );
          } else {
            setEditingRow(null);
          }
        }
      }
      return;
    }
    if (
      currentEditingRow &&
      String(currentEditingRow.rowId) === String(foundEdit.rowId)
    ) {
      return;
    }
    const target = currentDisplayRows.find(
      (r) => String(r.id) === String(foundEdit!.rowId),
    );
    if (target) {
      const resolvedId = idLookupRef.current.get(target.id) ?? foundEdit.rowId;
      const focusField =
        foundEdit.fieldToFocus ??
        effectiveColumnsRef.current.find((c) =>
          canEditRowCellRef.current(target.original, c, resolvedId),
        )?.field ??
        '';
      if (focusField) {
        lastRowModeRef.current = {
          rowId: String(resolvedId),
          fieldToFocus: focusField,
        };
        startRowEditRef.current(target.original, resolvedId, focusField);
      }
    }
  }, [
    canEditRowCellRef,
    commitRowEditRef,
    displayRowsRef,
    editingRowRef,
    effectiveColumnsRef,
    idLookupRef,
    rowModesModel,
    startRowEditRef,
  ]);

  const editingRowId = editingRow?.rowId;
  const editingRowFocusField = editingRow?.focusField;
  useEffect(() => {
    const nextPair =
      editingRowId !== undefined && editingRowFocusField !== undefined
        ? { rowId: String(editingRowId), fieldToFocus: editingRowFocusField }
        : null;
    const prevPair = lastRowModeRef.current;
    const unchanged =
      (prevPair === null && nextPair === null) ||
      (prevPair !== null &&
        nextPair !== null &&
        prevPair.rowId === nextPair.rowId &&
        prevPair.fieldToFocus === nextPair.fieldToFocus);
    if (unchanged) return;
    lastRowModeRef.current = nextPair;
    const nextModel: GridRowModesModel =
      editingRowId !== undefined && editingRowFocusField !== undefined
        ? {
            [editingRowId]: {
              mode: GridRowModes.Edit,
              fieldToFocus: editingRowFocusField,
            },
          }
        : {};
    onRowModesModelChange?.(nextModel);
    eventBusRef.current.publish('rowModesModelChange', nextModel);
  }, [editingRowId, editingRowFocusField, onRowModesModelChange]);

  const handleRowReorderDrop = useCallback(
    (
      targetRowId: GridRowId,
      position: 'before' | 'after',
      fallbackDraggedId?: string,
    ) => {
      const activeDragged =
        draggedRowIdRef.current ??
        draggedRowId ??
        (fallbackDraggedId ? fallbackDraggedId : null);
      draggedRowIdRef.current = null;
      setDraggedRowId(null);
      setRowDropTarget(null);

      if (
        activeDragged === null ||
        String(activeDragged) === String(targetRowId) ||
        isSortedOrFiltered ||
        !onRowOrderChange
      ) {
        return;
      }

      const oldIndex = rows.findIndex(
        (r, i) => String(resolveRowId(r, i, getRowId)) === String(activeDragged),
      );
      const rawTargetIndex = rows.findIndex(
        (r, i) => String(resolveRowId(r, i, getRowId)) === String(targetRowId),
      );

      if (oldIndex !== -1 && rawTargetIndex !== -1) {
        let targetIndex =
          position === 'after' ? rawTargetIndex + 1 : rawTargetIndex;
        if (oldIndex < targetIndex) {
          targetIndex -= 1;
        }
        targetIndex = Math.max(0, Math.min(rows.length - 1, targetIndex));
        if (oldIndex !== targetIndex) {
          onRowOrderChange({
            row: rows[oldIndex],
            oldIndex,
            targetIndex,
          });
        }
      }
    },
    [draggedRowId, getRowId, isSortedOrFiltered, onRowOrderChange, rows],
  );

  const handleLiveColumnDragEnter = useCallback(
    (targetField: string) => {
      if (!draggedField || draggedField === targetField) return;
      const now = Date.now();
      if (
        lastSwapRef.current.target === targetField &&
        now - lastSwapRef.current.ts < 90
      ) {
        return;
      }
      lastSwapRef.current = { target: targetField, ts: now };
      swapColumns(draggedField, targetField);
    },
    [draggedField, swapColumns],
  );

  const activeMenuColumn = columnMenuState.field
    ? table.getColumn(columnMenuState.field) ?? null
    : null;

  const hiddenColumnCount = table
    .getAllLeafColumns()
    .filter(
      (c) =>
        c.id !== GRID_CHECKBOX_SELECTION_FIELD &&
        c.id !== GRID_REORDER_COL_FIELD &&
        c.id !== GRID_DETAIL_PANEL_TOGGLE_FIELD &&
        !isHierarchyColId(c.id) &&
        !c.getIsVisible(),
    ).length;

  const sidebarPinnedColumns = useMemo(() => {
    const left: string[] = [];
    const right: string[] = [];
    for (const [field, info] of Object.entries(pinnedLayout)) {
      if (info.side === 'left') left.push(field);
      else if (info.side === 'right') right.push(field);
    }
    return { left, right };
  }, [pinnedLayout]);

  const findLastDataRowIndex = useCallback(
    (minRow: number) => {
      for (let r = allRenderEntries.length - 1; r >= minRow; r -= 1) {
        if (allRenderEntries[r]?.kind === 'data') {
          return r;
        }
      }
      return minRow;
    },
    [allRenderEntries],
  );

  const bodyRowActionsRef = useLatest<GridBodyRowActions<R>>({
    columns,
    rowGroupingModel,
    hasTreeData,
    displayRows,
    allRenderEntriesCount: allRenderEntries.length,
    findLastDataRowIndex,
    orderedVisibleDataRowIds,
    cellRange,
    editingRow,
    draggedRowId,
    draggedRowIdRef,
    lastCheckedRowIdRef,
    shiftClickHandledRef,
    isDraggingSelectionRef,
    isFillDraggingRef,
    fillSourceRangeRef,
    fillPreviewRangeRef,
    eventBus: eventBusRef.current,
    attachRowDragGhost,
    onRowClick,
    onRowDoubleClick,
    onCellClick,
    onCellDoubleClick,
    onToggleServerTreeNode: handleToggleServerTreeNode,
    toggleDetailPanel,
    selectRowRange,
    handleRowReorderDrop,
    startRowEdit,
    commitRowEdit,
    handleCommitCellEdit,
    focusCellAt,
    setEditingCell,
    setEditingRow,
    setCellRange,
    setFillPreviewRange,
    setCellContextMenu,
    setDraggedRowId,
    setRowDropTarget,
    commitAutoFill,
  });

  const moreActionsLabel =
    localeText.toolbarColumns === 'Columns' ? 'More actions' : '更多操作';

  return (
    <Paper
      variant="outlined"
      role="grid"
      className="MuiDataGrid-root"
      aria-label={ariaLabel}
      aria-rowcount={filteredRows.length + 1}
      aria-colcount={visibleLeafColumns.length}
      data-testid="datagrid-pro-root"
      data-density={density}
      data-auto-height={autoHeight ? 'true' : 'false'}
      data-col-virtualized={columnWindow.isVirtualized ? 'true' : 'false'}
      data-rendered-col-count={columnWindow.renderedCount}
      data-list-view={effectiveListView ? 'true' : 'false'}
      data-lazy-loading={isViewportLazy ? 'true' : 'false'}
      data-server-tree={isServerTreeMode ? 'true' : 'false'}
      data-sidebar-open={activeSidebarPanel ? 'true' : 'false'}
      sx={{
        ...gridThemeVars,
        '--DataGrid-cellFontSize': `${densityMetrics.fontSize}px`,
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: autoHeight ? 'auto' : height,
        borderRadius: '4px',
        overflow: 'hidden',
        bgcolor: 'var(--DataGrid-containerBackground, #FFFFFF)',
        borderColor: 'var(--DataGrid-rowBorderColor, #E0E0E0)',
        fontSize: '0.875rem',
        color: theme.palette.text.primary,
      }}
    >
      {DATA_GRID_STATIC_STYLES}
      {/* Slot: Toolbar */}
      {effectiveShowToolbar &&
        (() => {
          const handleDeleteSelected = onDeleteSelectedRows
            ? () => {
                onDeleteSelectedRows(selectedIds);
                clearSelection();
              }
            : undefined;
          const handleUndoAction =
            processRowUpdate && !pivotMode ? () => void handleUndo() : undefined;
          const handleRedoAction =
            processRowUpdate && !pivotMode ? () => void handleRedo() : undefined;
          const handleTogglePivotPanel = () => {
            if (activeSidebarPanel === 'pivot') {
              setActiveSidebarPanel(null);
            } else {
              setActiveSidebarPanel('pivot');
              setChartsPanelOpen(false);
            }
          };
          const handleToggleChartsPanel = toggleChartsPanelSafe;
          const handleToggleSidebar = () => {
            if (activeSidebarPanel) {
              setActiveSidebarPanel(null);
            } else {
              setActiveSidebarPanel(pivotMode ? 'pivot' : 'columns');
              setChartsPanelOpen(false);
            }
          };

          const toolbarRenderProps: GridToolbarRenderProps = {
            density,
            onDensityChange: setDensity,
            quickFilterText: quickInput,
            onQuickFilterChange: handleQuickFilterInput,
            selectedCount: selectedIds.length,
            selectedIds,
            onClearSelection: clearSelection,
            onDeleteSelected: handleDeleteSelected,
            activeFilterCount,
            hiddenColumnCount,
            onOpenColumns: handleShowColumnsPanel,
            onOpenFilters: (el) => handleShowFilterPanel(undefined, el),
            onExportCsv: handleExportCsv,
            onExportExcel: handleExportXlsx,
            onExportXlsx: handleExportXlsx,
            onExportJson: handleExportJson,
            onPrint: () => setPrintPreviewOpen(true),
            canUndo: editHistory.past.length > 0,
            canRedo: editHistory.future.length > 0,
            onUndo: handleUndoAction,
            onRedo: handleRedoAction,
            pivotMode,
            pivotPanelOpen: activeSidebarPanel === 'pivot',
            onTogglePivotPanel: handleTogglePivotPanel,
            chartsIntegration,
            chartsPanelOpen,
            onToggleChartsPanel: handleToggleChartsPanel,
            sidebarOpen: Boolean(activeSidebarPanel),
            activeSidebarPanel,
            onToggleSidebar: handleToggleSidebar,
            onSidebarPanelChange: setActiveSidebarPanel,
            disableColumnSelector,
            disableColumnFilter,
            disableDensitySelector,
            localeText,
          };

          const customToolbar = renderGridSlot(
            slots?.toolbar,
            toolbarRenderProps,
            slotProps?.toolbar,
          );
          if (customToolbar !== undefined) return customToolbar;
          return (
            <GridToolbar
              columnsButtonRef={columnsButtonRef}
              filterButtonRef={filterButtonRef}
              onOpenColumns={(el) => handleShowColumnsPanel(el)}
              onOpenFilters={(el) => handleShowFilterPanel(undefined, el)}
              hiddenColumnCount={hiddenColumnCount}
              activeFilterCount={activeFilterCount}
              density={density}
              onDensityChange={setDensity}
              quickFilterText={quickInput}
              onQuickFilterChange={handleQuickFilterInput}
              showQuickFilter={slotProps?.toolbar?.showQuickFilter ?? true}
              quickFilterPlaceholder={slotProps?.toolbar?.quickFilterPlaceholder}
              onExportCsv={(selectedOnly) => handleExportCsv(selectedOnly)}
              onExportXlsx={(selectedOnly) => handleExportXlsx(selectedOnly)}
              onExportJson={(selectedOnly) => handleExportJson(selectedOnly)}
              onPrint={() => setPrintPreviewOpen(true)}
              selectedCount={selectedIds.length}
              onClearSelection={clearSelection}
              onDeleteSelected={handleDeleteSelected}
              canUndo={editHistory.past.length > 0}
              canRedo={editHistory.future.length > 0}
              onUndo={handleUndoAction}
              onRedo={handleRedoAction}
              pivotMode={pivotMode}
              pivotPanelOpen={activeSidebarPanel === 'pivot'}
              onTogglePivotPanel={handleTogglePivotPanel}
              chartsIntegration={chartsIntegration}
              chartsPanelOpen={chartsPanelOpen}
              onToggleChartsPanel={handleToggleChartsPanel}
              sidebarOpen={Boolean(activeSidebarPanel)}
              onToggleSidebar={handleToggleSidebar}
              disableColumnSelector={disableColumnSelector}
              disableColumnFilter={disableColumnFilter}
              disableDensitySelector={disableDensitySelector}
              localeText={localeText}
            />
          );
        })()}

      {/* Official MUI X Row Grouping Dimension Bar (with Column Drop Zone & Single/Multiple Mode) */}
      {!pivotMode && (
        <GridRowGroupingBar
          rowGroupingModel={rowGroupingModel}
          columns={columns}
          isColumnDragging={Boolean(draggedField)}
          hasTreeData={hasTreeData}
          rowGroupingColumnMode={rowGroupingColumnMode}
          onRowGroupingColumnModeChange={setRowGroupingColumnMode}
          onAddGroupField={addRowGroupingColumn}
          onReorderGroupFields={reorderRowGroupingColumn}
          onRemoveGroupField={removeRowGroupingColumn}
          onClearGrouping={clearRowGrouping}
        />
      )}

      {/* Horizontal Body Wrapper: Main Scroll Viewport + Optional Docked Right Pivot Configurator */}
      <Box
        sx={{
          display: 'flex',
          flex: autoHeight ? '0 0 auto' : 1,
          minHeight: 0,
          overflow: autoHeight ? 'visible' : 'hidden',
        }}
      >
      {/* Main Scroll Viewport (Header + Header Filters + Rows + Detail Panels + Overlays) */}
      <Box
        ref={scrollerRef}
        onScroll={handleScrollerScroll}
        onKeyDown={handleGridClipboardCopy}
        onPaste={handleGridClipboardPaste}
        className="datagrid-scroller MuiDataGrid-main"
        sx={{
          position: 'relative',
          flex: 1,
          minWidth: 0,
          minHeight: 0,
          overflowX: 'auto',
          overflowY: autoHeight ? 'visible' : 'auto',
          bgcolor: 'var(--DataGrid-containerBackground, #FFFFFF)',
        }}
      >
        {effectiveListView ? (
          effectiveLoading ? (
            <GridLoadingOverlay
              densityMetrics={densityMetrics}
              columnWidths={[Math.max(320, viewportWidth || 640)]}
              localeText={localeText}
            />
          ) : displayRows.length === 0 ? (
            <GridEmptyOverlay
              hasActiveFilter={hasActiveFilter}
              onClearFilters={handleClearAllFilters}
              emptyStateAction={emptyStateAction}
              localeText={localeText}
            />
          ) : (
            <GridListView
              rows={displayRows}
              columns={effectiveColumns}
              listViewColumn={listViewColumn}
              checkboxSelection={effectiveCheckboxSelection}
              disableRowSelectionOnClick={disableRowSelectionOnClick}
              onRowClick={onRowClick}
              onRowDoubleClick={(params) => {
                onRowDoubleClick?.(params);
                eventBusRef.current.publish('rowDoubleClick', params);
              }}
              resolveRowIdForRow={(row, idx) =>
                resolveCanonicalRowId(row, idx)
              }
              allSelected={table.getIsAllPageRowsSelected()}
              someSelected={table.getIsSomePageRowsSelected()}
              onToggleAll={() => table.toggleAllPageRowsSelected()}
            />
          )
        ) : (
        <Box
          sx={{
            minWidth: '100%',
            width: Math.max(totalWidth, 100),
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Sticky Column Group Headers + Leaf Column Headers + Optional Header Filter Row */}
          <Box
            role="rowgroup"
            className="MuiDataGrid-columnHeaders"
            sx={{
              position: 'sticky',
              top: 0,
              zIndex: 6,
              display: 'flex',
              flexDirection: 'column',
              bgcolor: 'var(--DataGrid-containerBackground, #FFFFFF)',
            }}
          >
            {columnGroupHeaderRows.map((groupCells, depthIdx) => (
              <GridColumnGroupHeaderRow
                key={`col-group-row-${depthIdx}`}
                cells={groupCells}
                height={columnGroupHeaderHeight}
                pinnedColumnsSectionSeparator={pinnedColumnsSectionSeparator}
                showColumnVerticalBorder={showColumnVerticalBorder}
                isScrolledLeft={scrollState.isScrolledLeft}
                isScrolledRight={scrollState.isScrolledRight}
              />
            ))}

            {headerGroups.map((headerGroup) => {
              const renderHeaderItem = (
                header: (typeof headerGroup.headers)[number],
              ) => (
                <GridColumnHeader
                  key={header.id}
                  header={header}
                  table={table}
                  densityMetrics={densityMetrics}
                  pinnedInfo={pinnedLayout[header.column.id]}
                  pinnedColumnsSectionSeparator={pinnedColumnsSectionSeparator}
                  showColumnVerticalBorder={showColumnVerticalBorder}
                  isScrolledLeft={scrollState.isScrolledLeft}
                  isScrolledRight={scrollState.isScrolledRight}
                  onOpenMenu={handleOpenColumnMenu}
                  isMenuOpenForColumn={
                    columnMenuState.field === header.column.id &&
                    Boolean(columnMenuState.anchorEl)
                  }
                  disableColumnReorder={disableColumnReorder}
                  disableColumnMenu={disableColumnMenu}
                  onToggleSort={toggleColumnSort}
                  onColumnHeaderClick={(field) => {
                    const colDef = (
                      header.column.columnDef.meta as
                        | ColumnMetaExt<R>
                        | undefined
                    )?.colDef;
                    if (colDef) {
                      onColumnHeaderClick?.({ field, colDef });
                      eventBusRef.current.publish('columnHeaderClick', {
                        field,
                        colDef,
                      });
                    }
                  }}
                  isDragging={draggedField === header.column.id}
                  onColumnDragStart={(field) => {
                    lastSwapRef.current = { target: '', ts: 0 };
                    setDraggedField(field);
                  }}
                  onColumnDragEnter={handleLiveColumnDragEnter}
                  onColumnDragEnd={() => {
                    setDraggedField(null);
                    lastSwapRef.current = { target: '', ts: 0 };
                  }}
                  isFirstHierarchyCol={header.column.id === hierarchyFields[0]}
                  isAnyTreeGroupExpanded={expandedTreeGroups.size > 0}
                  disableMultipleRowSelection={disableMultipleRowSelection}
                  onToggleAllTreeGroups={
                    hasHierarchy
                      ? () => {
                          if (expandedTreeGroups.size > 0) {
                            collapseAllTreeGroups();
                          } else {
                            expandAllTreeGroups();
                          }
                        }
                      : undefined
                  }
                />
              );

              return (
                <Box
                  key={headerGroup.id}
                  role="row"
                  sx={{ display: 'flex', width: '100%' }}
                >
                  {columnWindow.isVirtualized ? (
                    <>
                      {columnWindow.leftIndices.map((idx) =>
                        headerGroup.headers[idx]
                          ? renderHeaderItem(headerGroup.headers[idx])
                          : null,
                      )}
                      {columnWindow.leftSpacerWidth > 0 && (
                        <Box
                          aria-hidden="true"
                          data-col-spacer="left"
                          sx={{
                            width: columnWindow.leftSpacerWidth,
                            minWidth: columnWindow.leftSpacerWidth,
                            flexShrink: 0,
                          }}
                        />
                      )}
                      {columnWindow.centerIndices.map((idx) =>
                        headerGroup.headers[idx]
                          ? renderHeaderItem(headerGroup.headers[idx])
                          : null,
                      )}
                      {columnWindow.rightSpacerWidth > 0 && (
                        <Box
                          aria-hidden="true"
                          data-col-spacer="right"
                          sx={{
                            width: columnWindow.rightSpacerWidth,
                            minWidth: columnWindow.rightSpacerWidth,
                            flexShrink: 0,
                          }}
                        />
                      )}
                      {columnWindow.rightIndices.map((idx) =>
                        headerGroup.headers[idx]
                          ? renderHeaderItem(headerGroup.headers[idx])
                          : null,
                      )}
                    </>
                  ) : (
                    headerGroup.headers.map((header) =>
                      renderHeaderItem(header),
                    )
                  )}
                </Box>
              );
            })}

            {effectiveHeaderFilters && headerGroups[0] && (
              <GridHeaderFilterRow
                headerGroup={headerGroups[0]}
                filterModel={filterModel}
                onHeaderFilterChange={setHeaderFilterValue}
                onHeaderFilterOperatorChange={setHeaderFilterOperator}
                pinnedLayout={pinnedLayout}
                pinnedColumnsSectionSeparator={pinnedColumnsSectionSeparator}
                showColumnVerticalBorder={showColumnVerticalBorder}
                isScrolledLeft={scrollState.isScrolledLeft}
                isScrolledRight={scrollState.isScrolledRight}
                columnWindow={columnWindow}
              />
            )}
          </Box>

          {/* Official MUI X Pro Top Pinned Rows */}
          {effectivePinnedRows?.top && effectivePinnedRows.top.length > 0 && (
            <GridPinnedRowsSection
              position="top"
              rows={effectivePinnedRows.top}
              visibleColumns={visualLeafColumns}
              getRowId={effectiveGetRowId}
              densityMetrics={densityMetrics}
              stickyTopOffset={stickyHeaderTotalHeight}
              pinnedLayout={pinnedLayout}
              pinnedColumnsSectionSeparator={pinnedColumnsSectionSeparator}
              showCellVerticalBorder={showCellVerticalBorder}
              isScrolledLeft={scrollState.isScrolledLeft}
              isScrolledRight={scrollState.isScrolledRight}
              showVerticalShadow={scrollState.isScrolledTop}
            />
          )}

          {/* Body Rows (Flat or Tree Data, with Automatic Window Virtualization) or Overlay */}
          <Box
            role="rowgroup"
            className="MuiDataGrid-virtualScrollerRenderZone"
            data-virtualized={shouldVirtualize ? 'true' : 'false'}
            data-col-virtualized={columnWindow.isVirtualized ? 'true' : 'false'}
            data-rendered-col-count={columnWindow.renderedCount}
            sx={{ position: 'relative', flex: 1, zIndex: 1 }}
          >
            {/* Non-destructive top LinearProgress when reloading existing rows */}
            {effectiveLoading &&
              totalRenderedRows > 0 &&
              loadingOverlayVariant !== 'skeleton' && (
                <LinearProgress
                  aria-label={localeText.loadingOverlayLabel}
                  data-testid="grid-linear-progress"
                  sx={{
                    position: 'sticky',
                    top: stickyHeaderTotalHeight,
                    left: 0,
                    width: viewportWidth > 0 ? `${viewportWidth}px` : '100%',
                    height: 2.5,
                    zIndex: 7,
                    mb: '-2.5px',
                  }}
                />
              )}

            {effectiveLoading &&
              (totalRenderedRows === 0 ||
                loadingOverlayVariant === 'skeleton') &&
              (renderGridSlot(
                slots?.loadingOverlay,
                { densityMetrics, localeText },
                slotProps?.loadingOverlay,
              ) ?? (
                <GridLoadingOverlay
                  densityMetrics={densityMetrics}
                  columnWidths={visibleLeafColumns.map((c) => c.getSize())}
                  localeText={localeText}
                />
              ))}

            {dsError && !effectiveLoading ? (
              <Box
                role="alert"
                sx={{
                  py: 6,
                  px: 2,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 1.5,
                  width: viewportWidth > 0 ? `${viewportWidth}px` : '100%',
                  position: 'sticky',
                  left: 0,
                }}
              >
                <Typography sx={{ fontSize: '0.875rem', color: gridPalette.error }}>
                  {dsError}
                </Typography>
                <Button
                  size="small"
                  variant="outlined"
                  color="primary"
                  onClick={() => {
                    activeDataSourceCache?.clear();
                    setDsRetryTick((t) => t + 1);
                  }}
                >
                  {localeText.dataSourceErrorRetry}
                </Button>
              </Box>
            ) : !effectiveLoading && totalRenderedRows === 0 ? (
              hasActiveFilter && slots?.noResultsOverlay !== undefined ? (
                renderGridSlot(
                  slots.noResultsOverlay,
                  { onClearFilters: handleClearAllFilters, localeText },
                  slotProps?.noResultsOverlay,
                )
              ) : !hasActiveFilter && slots?.noRowsOverlay !== undefined ? (
                renderGridSlot(
                  slots.noRowsOverlay,
                  { emptyStateAction, localeText },
                  slotProps?.noRowsOverlay,
                )
              ) : (
                <GridEmptyOverlay
                  hasActiveFilter={hasActiveFilter}
                  onClearFilters={handleClearAllFilters}
                  emptyStateAction={emptyStateAction}
                  localeText={localeText}
                />
              )
            ) : (
              <Box
                sx={{
                  opacity:
                    effectiveLoading &&
                    totalRenderedRows > 0 &&
                    loadingOverlayVariant !== 'skeleton'
                      ? 0.58
                      : 1,
                  transition: 'opacity 140ms ease',
                }}
              >
                {virtualWindow.topSpacerHeight > 0 && (
                  <Box
                    aria-hidden="true"
                    data-virtual-spacer="top"
                    sx={{
                      height: `${virtualWindow.topSpacerHeight}px`,
                      flexShrink: 0,
                    }}
                  />
                )}
                {visibleRenderEntries.map((entry, sliceIdx) => {
                  const rowIndex = virtualWindow.startIndex + sliceIdx;

                  if (entry.kind === 'lazy-skeleton') {
                    return (
                      <GridLazySkeletonRow
                        key={`lazy-skel-${entry.absIndex}`}
                        absIndex={entry.absIndex}
                        rowHeight={densityMetrics.rowHeight}
                        visualLeafColumns={visualLeafColumns}
                      />
                    );
                  }

                  if (entry.kind === 'tree-group') {
                    return (
                      <GridTreeGroupRow
                        key={`tree-grp-${entry.treeNode.id}`}
                        node={entry.treeNode}
                        rowIndex={rowIndex}
                        isExpanded={expandedTreeGroups.has(entry.treeNode.id)}
                        onToggle={toggleTreeGroup}
                        visibleColumns={visualLeafColumns}
                        aggregationModel={aggregationModel}
                        groupingColDef={groupingColDef}
                        rowGroupingModel={
                          hasRowGrouping ? rowGroupingModel : undefined
                        }
                        rowGroupingColumnMode={rowGroupingColumnMode}
                        densityMetrics={densityMetrics}
                        pinnedLayout={pinnedLayout}
                        pinnedColumnsSectionSeparator={
                          pinnedColumnsSectionSeparator
                        }
                        showCellVerticalBorder={showCellVerticalBorder}
                        isScrolledLeft={scrollState.isScrolledLeft}
                        isScrolledRight={scrollState.isScrolledRight}
                        onFocusCell={focusCellAt}
                        totalRenderedRows={totalRenderedRows}
                      />
                    );
                  }

                  const row = entry.row;
                  const rowId =
                    idLookup.get(row.id) ??
                    resolveCanonicalRowId(row.original, rowIndex);
                  const isRowInEditMode =
                    editMode === 'row' &&
                    editingRow !== null &&
                    String(editingRow.rowId) === String(rowId);
                  const isRowCellEditing =
                    editMode === 'cell' &&
                    editingCell !== null &&
                    String(editingCell.rowId) === String(rowId);
                  const isExpanded =
                    Boolean(effectiveDetailPanelContent) &&
                    expandedRowIdSet.has(rowId);
                  const shouldMountDetailPanel =
                    Boolean(effectiveDetailPanelContent) &&
                    (isExpanded || everExpandedDetailIds.has(String(rowId)));
                  const isRowDragged =
                    draggedRowId !== null &&
                    String(draggedRowId) === String(rowId);
                  const rowDropPos =
                    rowDropTarget &&
                    String(rowDropTarget.rowId) === String(rowId) &&
                    !isRowDragged
                      ? rowDropTarget.position
                      : null;
                  const rowOverlapsCellRange = Boolean(
                    normalizedCellRange &&
                      rowIndex >= normalizedCellRange.minRow &&
                      rowIndex <= normalizedCellRange.maxRow,
                  );
                  const rowOverlapsFillPreview = Boolean(
                    normalizedFillPreviewRange &&
                      rowIndex >= normalizedFillPreviewRange.minRow &&
                      rowIndex <= normalizedFillPreviewRange.maxRow,
                  );
                  const fillHandleColIndex =
                    normalizedCellRange &&
                    rowIndex === normalizedCellRange.maxRow
                      ? normalizedCellRange.maxCol
                      : -1;
                  const serverTreeNode = isServerTreeMode
                    ? serverTreeMetaById.get(String(rowId))
                    : undefined;

                  return (
                    <GridBodyRow
                      key={row.id}
                      row={row}
                      rowOriginal={row.original}
                      rowId={rowId}
                      rowIndex={rowIndex}
                      totalRenderedRows={totalRenderedRows}
                      treeLeafNode={entry.treeNode}
                      serverTreeNode={serverTreeNode}
                      isSelected={row.getIsSelected()}
                      canSelectRow={row.getCanSelect()}
                      isRowInEditMode={isRowInEditMode}
                      editingCellField={
                        isRowCellEditing ? editingCell.field : null
                      }
                      editingCellInitialTypedValue={
                        isRowCellEditing
                          ? editingCell.initialTypedValue
                          : undefined
                      }
                      editingRowState={isRowInEditMode ? editingRow : null}
                      isExpanded={isExpanded}
                      shouldMountDetailPanel={shouldMountDetailPanel}
                      detailViewportWidth={
                        shouldMountDetailPanel ? viewportWidth : 0
                      }
                      isRowDragged={isRowDragged}
                      rowDropPos={rowDropPos}
                      rowCellRange={rowOverlapsCellRange ? cellRange : null}
                      isMultiCellRange={
                        rowOverlapsCellRange ? isMultiCellRange : false
                      }
                      rowFillPreviewRange={
                        rowOverlapsFillPreview ? fillPreviewRange : null
                      }
                      fillHandleColIndex={fillHandleColIndex}
                      draggedField={draggedField}
                      columnWindow={columnWindow}
                      visualLeafColumns={visualLeafColumns}
                      pinnedLayout={pinnedLayout}
                      pinnedColumnsSectionSeparator={
                        pinnedColumnsSectionSeparator
                      }
                      showCellVerticalBorder={showCellVerticalBorder}
                      isScrolledLeft={scrollState.isScrolledLeft}
                      isScrolledRight={scrollState.isScrolledRight}
                      densityMetrics={densityMetrics}
                      gridPalette={gridPalette}
                      rowSpanMatrix={effectiveRowSpanning ? rowSpanMatrix : null}
                      hasAnyColSpan={hasAnyColSpan}
                      visibleColDefsForMatrix={visibleColDefsForMatrix}
                      firstDataColId={firstDataColId}
                      editMode={editMode}
                      effectiveCheckboxSelection={effectiveCheckboxSelection}
                      disableRowSelectionOnClick={disableRowSelectionOnClick}
                      disableMultipleRowSelection={disableMultipleRowSelection}
                      effectiveRowReordering={effectiveRowReordering}
                      isSortedOrFiltered={isSortedOrFiltered}
                      effectiveCellSelection={effectiveCellSelection}
                      pivotMode={pivotMode}
                      hasRowGrouping={hasRowGrouping}
                      rowGroupingColumnMode={rowGroupingColumnMode}
                      hasProcessRowUpdate={Boolean(processRowUpdate)}
                      keepDetailContentMounted={keepDetailContentMounted}
                      hasRowClickHandler={Boolean(onRowClick)}
                      moreActionsLabel={moreActionsLabel}
                      getRowHeight={getRowHeight}
                      getRowSpacing={getRowSpacing}
                      getRowClassName={getRowClassName}
                      getCellClassName={getCellClassName}
                      effectiveDetailPanelContent={effectiveDetailPanelContent}
                      getDetailPanelHeight={getDetailPanelHeight}
                      canEditRowCell={canEditRowCell}
                      formatCellValue={formatCellValue}
                      actionsRef={bodyRowActionsRef}
                    />
                  );
                })}
                {virtualWindow.bottomSpacerHeight > 0 && (
                  <Box
                    aria-hidden="true"
                    data-virtual-spacer="bottom"
                    sx={{
                      height: `${virtualWindow.bottomSpacerHeight}px`,
                      flexShrink: 0,
                    }}
                  />
                )}
                {/* Infinite Scroll / Lazy Loading Bottom Spinner Strip */}
                {!effectivePagination &&
                  effectiveLoading &&
                  totalRenderedRows > 0 && (
                    <Box
                      data-testid="grid-lazy-loading-row"
                      sx={{
                        position: 'sticky',
                        left: 0,
                        width:
                          viewportWidth > 0 ? `${viewportWidth}px` : '100%',
                        py: 1.5,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 1,
                        borderTop: `1px solid ${gridPalette.border}`,
                        bgcolor: gridPalette.surfaceSubtle,
                      }}
                    >
                      <CircularProgress size={16} thickness={4.5} />
                      <Typography
                        sx={{ fontSize: '0.8125rem', color: gridPalette.textSecondary }}
                      >
                        {localeText.lazyLoadingLabel}
                      </Typography>
                    </Box>
                  )}
              </Box>
            )}
          </Box>

          {/* Official MUI X Sticky Bottom Aggregation Footer Row */}
          {hasAggregationRow && (
            <GridAggregationFooterRow
              rows={filteredRows}
              visibleColumns={visualLeafColumns}
              aggregationModel={aggregationModel}
              densityMetrics={densityMetrics}
              stickyBottomOffset={bottomPinnedHeight}
              pinnedLayout={pinnedLayout}
              pinnedColumnsSectionSeparator={pinnedColumnsSectionSeparator}
              showCellVerticalBorder={showCellVerticalBorder}
              isScrolledLeft={scrollState.isScrolledLeft}
              isScrolledRight={scrollState.isScrolledRight}
              showVerticalShadow={
                scrollState.isScrolledBottom && bottomPinnedHeight === 0
              }
            />
          )}

          {/* Official MUI X Pro Bottom Pinned Rows (e.g. Live Summary Row) */}
          {effectivePinnedRows?.bottom &&
            effectivePinnedRows.bottom.length > 0 && (
              <GridPinnedRowsSection
                position="bottom"
                rows={effectivePinnedRows.bottom}
                visibleColumns={visualLeafColumns}
                getRowId={effectiveGetRowId}
                densityMetrics={densityMetrics}
                stickyTopOffset={0}
                pinnedLayout={pinnedLayout}
                pinnedColumnsSectionSeparator={pinnedColumnsSectionSeparator}
                showCellVerticalBorder={showCellVerticalBorder}
                isScrolledLeft={scrollState.isScrolledLeft}
                isScrolledRight={scrollState.isScrolledRight}
                showVerticalShadow={scrollState.isScrolledBottom}
              />
            )}
        </Box>
        )}
      </Box>

      {/* Official MUI X Premium Unified Right-Docked Sidebar (Columns / Filters / Pivot) */}
      {activeSidebarPanel && (
        <Suspense fallback={null}>
          <LazyGridSidebar
            activePanel={activeSidebarPanel}
            onPanelChange={(next) => {
              setActiveSidebarPanel(next);
              setChartsPanelOpen(false);
            }}
            onClose={() => setActiveSidebarPanel(null)}
            columns={columns}
            columnVisibilityModel={columnVisibility}
            onToggleColumnVisibility={(field) =>
              setColumnVisibilityField(field, columnVisibility[field] === false)
            }
            onShowAllColumns={showAllColumns}
            onResetColumns={() => {
              showAllColumns();
              resetColumnWidths();
            }}
            pinnedColumns={sidebarPinnedColumns}
            onPinColumn={pinColumn}
            disableColumnPinning={disableColumnPinning}
            filterModel={filterModel}
            onFilterModelChange={setFilterModel}
            pivotMode={pivotMode}
            onPivotModeChange={onPivotModeChange}
            pivotModel={effectivePivotModel}
            onPivotModelChange={handlePivotModelChange}
            localeText={localeText}
          />
        </Suspense>
      )}

      {/* Official MUI X Premium Right-Docked Charts Integration Sidebar */}
      {chartsIntegration && chartsPanelOpen && (
        <Suspense fallback={null}>
          <LazyGridChartsPanel
            rows={chartRows}
            columns={columns}
            chartModel={chartModel}
            onChartModelChange={setChartModel}
            activeCrossFilterValue={
              activeChartCrossFilter ? String(activeChartCrossFilter.value) : null
            }
            onCrossFilterSelect={
              pivotMode
                ? undefined
                : (field, rawKey) => {
                    const targetCol = columns.find((c) => c.field === field);
                    setFilterModel((prev) =>
                      upsertExactValueFilter(prev, field, rawKey, targetCol),
                    );
                  }
            }
            onClearCrossFilter={
              pivotMode
                ? undefined
                : (field) => {
                    setFilterModel((prev) => ({
                      ...prev,
                      items: prev.items.filter((i) => i.field !== field),
                    }));
                  }
            }
            onClose={() => setChartsPanelOpen(false)}
          />
        </Suspense>
      )}
      </Box>

      {/* Footer & Pagination (with official slots.footer / slots.pagination & hideFooter support) */}
      {!hideFooter &&
        (() => {
          const footerTotalFilteredRows =
            effectivePaginationMode === 'server' &&
            typeof effectiveRowCount === 'number'
              ? effectiveRowCount
              : filteredRows.length;
          const footerTotalRows =
            typeof effectiveRowCount === 'number'
              ? effectiveRowCount
              : pivotMode && pivotResult
                ? pivotResult.rows.length
                : effectiveSourceRows.length;
          const footerPaginationEnabled =
            effectivePagination && !hideFooterPagination && !hasHierarchy;
          const footerBaseProps = {
            totalFilteredRows: footerTotalFilteredRows,
            totalRows: footerTotalRows,
            loadedRowCount: effectiveSourceRows.length,
            serverMode:
              effectivePaginationMode === 'server' ||
              effectiveSortingMode === 'server' ||
              effectiveFilterMode === 'server',
            selectedCount: selectedIds.length,
            paginationEnabled: footerPaginationEnabled,
            hideSelectedRowCount: hideFooterSelectedRowCount,
            page: table.state.pagination.pageIndex,
            pageSize: table.state.pagination.pageSize,
            pageSizeOptions,
            onPageChange: (nextPage: number) => table.setPageIndex(nextPage),
            onPageSizeChange: (nextSize: number) => table.setPageSize(nextSize),
            treeVisibleRowCount:
              hasHierarchy && treeFlatRows ? treeFlatRows.length : null,
            hierarchyMode: hasTreeData
              ? ('tree' as const)
              : hasRowGrouping
                ? ('rowGrouping' as const)
                : null,
            cellRangeStats,
            localeText,
            paginationSlot: slots?.pagination,
            paginationSlotProps: slotProps?.pagination,
          };
          const customFooter = renderGridSlot(
            slots?.footer,
            footerBaseProps,
            slotProps?.footer,
          );
          if (customFooter !== undefined) return customFooter;
          return <GridFooter {...footerBaseProps} />;
        })()}

      {/* Popover: Column Visibility, Pinning & Drag-Reorder Management */}
      {Boolean(columnsAnchor) && (
        <GridColumnsPanel
          anchorEl={columnsAnchor}
          onClose={() => setColumnsAnchor(null)}
          table={table}
          pinnedLayout={pinnedLayout}
          onPinColumn={pivotMode || disableColumnPinning ? undefined : pinColumn}
          onReorderColumn={
            pivotMode || disableColumnReorder ? undefined : reorderColumn
          }
          onShowAll={showAllColumns}
          onResetWidths={resetColumnWidths}
          onAutosizeAll={autosizeAllColumns}
          localeText={localeText}
        />
      )}

      {/* Popover: Multi-Condition Filter Panel (with isAnyOf Multi-Select Support) */}
      {Boolean(filterAnchor) && (
        <GridFilterPanel
          anchorEl={filterAnchor}
          onClose={() => setFilterAnchor(null)}
          columns={effectiveColumns}
          rows={
            pivotMode && pivotResult
              ? (pivotResult.rows as unknown as R[])
              : rows
          }
          filterModel={filterModel}
          onFilterModelChange={setFilterModel}
          localeText={localeText}
        />
      )}

      {/* Menu: Per-Column Context Menu */}
      {Boolean(columnMenuState.anchorEl) && (
        <GridColumnMenu
          anchorEl={columnMenuState.anchorEl}
          column={activeMenuColumn}
          onClose={handleCloseColumnMenu}
          onSort={setColumnSort}
          onFilterByColumn={handleFilterFromMenu}
          onPinColumn={pinColumn}
          onHideColumn={hideColumn}
          onAutosizeColumn={autosizeColumn}
          onOpenManageColumns={() => handleShowColumnsPanel()}
          aggregationFunction={
            activeMenuColumn ? aggregationModel[activeMenuColumn.id] : undefined
          }
          onAggregationChange={setColumnAggregation}
          canGroupByColumn={!hasTreeData && !pivotMode}
          isGroupedByColumn={
            activeMenuColumn
              ? rowGroupingModel.includes(activeMenuColumn.id)
              : false
          }
          onToggleGroupByColumn={toggleRowGroupingColumn}
          disableColumnFilter={disableColumnFilter}
          disableColumnSelector={disableColumnSelector}
          localeText={localeText}
        />
      )}

      {/* Menu: Enterprise Cell Right-Click Context Menu */}
      {Boolean(cellContextMenu) && (
        <GridCellContextMenu
          menuState={cellContextMenu}
          rangeLabel={
            isMultiCellRange && normalizedCellRange
              ? `${normalizedCellRange.maxRow - normalizedCellRange.minRow + 1}×${normalizedCellRange.maxCol - normalizedCellRange.minCol + 1}`
              : undefined
          }
          onClose={() => setCellContextMenu(null)}
          onCopy={() => {
            if (effectiveCellSelection && cellRange && isMultiCellRange) {
              const tsv = serializeCellRangeToTsv(
                renderRowsForMatrix,
                visibleColDefsForMatrix,
                cellRange,
              );
              if (tsv) {
                if (
                  typeof navigator !== 'undefined' &&
                  navigator.clipboard?.writeText
                ) {
                  void navigator.clipboard.writeText(tsv).catch(() => {});
                }
                const lines = tsv.split('\n');
                const cols = lines[0]?.split('\t').length ?? 1;
                onClipboardCopy?.({ rowCount: lines.length, colCount: cols });
                return;
              }
            }
            if (cellContextMenu?.formattedValue) {
              if (
                typeof navigator !== 'undefined' &&
                navigator.clipboard?.writeText
              ) {
                void navigator.clipboard
                  .writeText(cellContextMenu.formattedValue)
                  .catch(() => {});
              }
              onClipboardCopy?.({ rowCount: 1, colCount: 1 });
            }
          }}
          onFilterByValue={(field, rawVal) => {
            const targetCol = columns.find((c) => c.field === field);
            setFilterModel((prev) =>
              upsertExactValueFilter(prev, field, rawVal, targetCol),
            );
          }}
          onToggleGroupBy={toggleRowGroupingColumn}
          onPinColumn={pinColumn}
          onOpenChartForColumn={
            chartsIntegration
              ? (field) => {
                  const { valueColumns } = getChartEligibleFields(columns);
                  const targetCol = columns.find((c) => c.field === field);
                  if (targetCol?.type === 'number') {
                    setChartModel((prev) => ({
                      ...prev,
                      valueField: field,
                      aggFunc: 'sum',
                    }));
                  } else {
                    setChartModel((prev) => ({
                      ...prev,
                      dimensionField: field,
                      valueField:
                        prev.valueField ||
                        valueColumns[0]?.field ||
                        columns[0]?.field ||
                        '',
                    }));
                  }
                  setActiveSidebarPanel(null);
                  setChartsPanelOpen(true);
                }
              : undefined
          }
          onExportXlsx={() => {
            void handleExportXlsx(false);
          }}
        />
      )}

      {/* Dialog: Official MUI X Print Preview & Export */}
      {printPreviewOpen && (
        <Suspense fallback={null}>
          <LazyGridPrintPreviewDialog
            open={printPreviewOpen}
            onClose={() => setPrintPreviewOpen(false)}
            title={ariaLabel}
            rows={table.getPrePaginatedRowModel().rows.map((r) => r.original)}
            selectedRows={table
              .getSelectedRowModel()
              .rows.map((r) => r.original)}
            columns={getVisibleDataColDefs()}
            aggregationModel={aggregationModel}
          />
        </Suspense>
      )}
    </Paper>
  );
}
