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
import Typography from '@mui/material/Typography';
import { useTheme, useThemeProps } from '@mui/material/styles';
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
import type {
  DataGridProProps,
  GridChartModel,
  GridColDef,
  GridPivotModel,
  GridRowId,
  GridSidebarPanel,
  GridToolbarRenderProps,
  GridValidRowModel,
} from './types';
import {
  GRID_CHECKBOX_SELECTION_FIELD,
  GRID_DETAIL_PANEL_TOGGLE_FIELD,
  GRID_REORDER_COL_FIELD,
  computeVirtualRowWindow,
  createRowFilterPredicate,
  getDensityMetrics,
  isHierarchyColId,
  resolveCellValue,
  resolveRowId,
  serializeCellRangeToTsv,
  upsertExactValueFilter,
  type TreeFlatRow,
} from './core/gridCore';
import { buildPivotTable } from './core/pivotEngine';
import { getChartEligibleFields } from './core/chartEngine';
import { computeColSpanRow, computeRowSpanMatrix } from './core/spanEngine';
import { resolveLocaleText } from './core/localeText';
import {
  createGridEventBus,
  renderGridSlot,
  resolvePanelOpenTarget,
  resolveToolbarVisibility,
} from './core/gridApiHelpers';
import { useGridEditHistory } from './core/useGridEditHistory';
import { useGridExport } from './core/useGridExport';
import { useGridClipboard } from './core/useGridClipboard';
import {
  useGridDataSourceEffects,
  useGridDataSourceState,
  useGridViewportLazyEffect,
} from './core/useGridDataSource';
import { useGridEditing } from './core/useGridEditing';
import { useGridReorder } from './core/useGridReorder';
import { useGridImperativeApi } from './core/useGridImperativeApi';
import {
  computeAutoPageSize,
  computeVirtualColumnWindow,
} from './core/columnVirtualizer';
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
import { GridPinnedRowsSection } from './components/GridPinnedRowsSection';
import { GridAggregationFooterRow } from './components/GridAggregationFooterRow';
import { GridTreeGroupRow } from './components/GridTreeGroupRow';
import { GridFooter } from './components/GridFooter';
import { GridEmptyOverlay, GridLoadingOverlay } from './components/GridOverlays';
import { gridClasses } from './gridClasses';
import {
  GridRootStyles,
  buildDataGridPalette,
  type DataGridPaletteTokens,
  type GridRootOwnerState,
} from './gridStaticStyles';

const DEFAULT_PAGE_SIZE_OPTIONS: number[] = [10, 25, 50, 100];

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

function DataGridProInner<R extends GridValidRowModel>(
  inProps: DataGridProProps<R>,
  forwardedRef: React.ForwardedRef<HTMLDivElement>,
) {
  const props = useThemeProps({ props: inProps, name: 'MuiDataGrid' });
  const theme = useTheme();
  const gridPalette = useMemo(() => buildDataGridPalette(theme), [theme]);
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
    'aria-label': ariaLabelProp,
    'aria-labelledby': ariaLabelledBy,
    'aria-describedby': ariaDescribedBy,
    id,
    'data-testid': dataTestId,
    className,
    style,
    sx,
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

  // Built-in official MUI X DataSource, Server-Side Tree & Viewport Lazy state
  const dataSourceState = useGridDataSourceState<R>({
    dataSource,
    dataSourceCache,
    lazyLoading,
    pivotMode,
    treeData: props.treeData,
    effectiveGetRowId,
  });
  const {
    activeDataSourceCache,
    hasDataSource,
    isServerTreeMode,
    isViewportLazy,
    dsRows,
    setDsRows,
    dsRowCount,
    dsLoading,
    dsError,
    setDsRetryTick,
    lazyRowMap,
    setLazyRowMap,
    lazyTotalCount,
    lazyInitialLoading,
    lazyHydratedRows,
    lazyHydratedIndices,
    lazyAbsIndexByRow,
    setServerTreeChildrenMap,
    serverTreeVisibleRows,
    serverTreeMetaById,
  } = dataSourceState;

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
    columnSizing: effectiveColumnSizing,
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

  // Drive DataSource server queries, LRU cache, server-tree lazy expansion & initial lazy chunk
  const {
    stableSortModel,
    stableFilterModel,
    dataSourceGetRowsRef,
    handleToggleServerTreeNode,
  } = useGridDataSourceEffects<R>({
    state: dataSourceState,
    dataSource,
    effectivePagination,
    paginationModel,
    sortModel,
    filterModel,
    lazyLoadingChunkSize,
    onDataSourceErrorRef,
  });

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
  const {
    editHistory,
    editHistoryRef,
    recordEditBatch,
    handleUndo,
    handleRedo,
    getEditHistoryState,
  } = useGridEditHistory<R>({
    processRowUpdate,
    onProcessRowUpdateError,
    onUndoRedo,
    pivotMode,
  });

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

  // Official MUI X live column drag-reorder + row drag-reorder state & handlers
  const {
    draggedField,
    draggedRowId,
    setDraggedRowId,
    draggedRowIdRef,
    rowDropTarget,
    setRowDropTarget,
    handleRowReorderDrop,
    handleColumnDragStart,
    handleLiveColumnDragEnter,
    handleColumnDragEnd,
  } = useGridReorder<R>({
    rows,
    getRowId,
    isSortedOrFiltered,
    onRowOrderChange,
    swapColumns,
  });

  // Official MUI X Shift+Click checkbox range selection anchor
  const lastCheckedRowIdRef = useRef<string | null>(null);
  const shiftClickHandledRef = useRef(false);

  const paginationPageIndex = table.state.pagination.pageIndex;
  const paginationPageSize = table.state.pagination.pageSize;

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

  const { handleExportCsv, handleExportXlsx, handleExportJson } =
    useGridExport<R>({
      table,
      getVisibleDataColDefs,
      columnGroupingModel: effectiveHookProps.columnGroupingModel,
      rowSpanning: props.rowSpanning,
      pivotMode,
      csvFileName: slotProps?.toolbar?.csvFileName,
      excelFileName: slotProps?.toolbar?.excelFileName,
      onExport,
    });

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

  const totalRenderedRows = isViewportLazy
    ? lazyTotalCount
    : allRenderEntries.length;

  const {
    editingCell,
    setEditingCell,
    editingRow,
    setEditingRow,
    handleCommitCellEdit,
    startRowEdit,
    commitRowEdit,
    startRowEditRef,
    commitRowEditRef,
  } = useGridEditing<R>({
    editMode,
    cellModesModel,
    onCellModesModelChange,
    rowModesModel,
    onRowModesModelChange,
    effectiveColumns,
    displayRows,
    idLookup,
    canEditRowCell,
    resolveCanonicalRowId,
    processRowUpdate,
    onProcessRowUpdateError,
    recordEditBatch,
    focusCellAt,
    totalRenderedRows,
    eventBusRef,
  });

  const {
    cellRange,
    setCellRange,
    fillPreviewRange,
    setFillPreviewRange,
    isDraggingSelectionRef,
    isFillDraggingRef,
    fillSourceRangeRef,
    fillPreviewRangeRef,
    normalizedCellRange,
    normalizedFillPreviewRange,
    isMultiCellRange,
    cellRangeStats,
    commitAutoFill,
    handleGridClipboardCopy,
    handleGridClipboardPaste,
  } = useGridClipboard<R>({
    effectiveCellSelection,
    pivotMode,
    hasHierarchy,
    rowGroupingModel,
    rowGroupingColumnMode,
    paginationPageIndex,
    paginationPageSize,
    filteredRowsLength: filteredRows.length,
    renderRowsForMatrix,
    visibleColDefsForMatrix,
    selectedIdsCount: selectedIds.length,
    table,
    getVisibleDataColDefs,
    canEditRowCell,
    resolveCanonicalRowId,
    processRowUpdate,
    onProcessRowUpdateError,
    splitClipboardPastedText,
    processCellPaste,
    onClipboardCopy,
    onClipboardPaste,
    onClipboardClear,
    onCellAutoFill,
    recordEditBatch,
    editHistoryRef,
    handleUndo,
    handleRedo,
    isEditingAny: Boolean(editingCell || editingRow),
  });

  const hasDynamicRowHeight = Boolean(getRowHeight) && !pivotMode;
  const effectiveRowSpanning =
    rowSpanning &&
    !pivotMode &&
    !hasHierarchy &&
    editMode !== 'row' &&
    !hasDynamicRowHeight;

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
  useGridViewportLazyEffect<R>({
    state: dataSourceState,
    dataSourceGetRowsRef,
    lazyLoadingChunkSize,
    stableSortModel,
    stableFilterModel,
    virtualWindowStartIndex: virtualWindow.startIndex,
    virtualWindowEndIndex: virtualWindow.endIndex,
    onDataSourceErrorRef,
  });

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
      effectiveColumnSizing,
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
  useGridImperativeApi<R>({
    apiRef,
    exportState,
    restoreState,
    getOrBuildRowByIdMap,
    effectiveSourceRows,
    lazyHydratedIndices,
    effectiveGetRowId,
    effectiveRowCount,
    table,
    setRowSelectionModel,
    selectRow,
    isViewportLazy,
    setLazyRowMap,
    hasDataSource,
    setDsRows,
    onRowsUpdate,
    rows,
    setInternalRowOverride,
    eventBusRef,
    effectiveColumnByFieldMap,
    effectiveColumns,
    getVisibleDataColDefs,
    setColumnVisibilityField,
    setColumnVisibilityModel,
    setColumnWidth,
    pinColumn,
    autosizeAllColumns,
    setFilterModel,
    setQuickFilterValues,
    setSortModel,
    sortModel,
    setPaginationModel,
    setDensity,
    setRowGroupingModel,
    setAggregationModel,
    handleShowFilterPanel,
    handleHideFilterPanel,
    handleShowColumnsPanel,
    handleHideColumnsPanel,
    handleShowPreferences,
    handleHidePreferences,
    setColumnsAnchor,
    setFilterAnchor,
    setActiveSidebarPanel,
    setChartsPanelOpen,
    toggleChartsPanelSafe,
    handleExportCsv,
    handleExportXlsx,
    handleExportJson,
    setPrintPreviewOpen,
    handleUndo,
    handleRedo,
    getEditHistoryState,
    scrollerRef,
    totalRenderedRows,
    rowHeight: densityMetrics.rowHeight,
    focusCellAt,
    allRenderEntries,
    visualLeafColumns,
    setEditingCell,
    setEditingRow,
    displayRows,
    idLookup,
    canEditRowCell,
    startRowEditRef,
    commitRowEditRef,
    activeDataSourceCache,
    setDsRetryTick,
  });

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

  const rootOwnerState = useMemo<GridRootOwnerState>(
    () => ({
      autoHeight,
      height,
      density,
      cellPaddingX: densityMetrics.cellPaddingX,
      fontSize: densityMetrics.fontSize,
    }),
    [autoHeight, density, densityMetrics.cellPaddingX, densityMetrics.fontSize, height],
  );

  return (
    <GridRootStyles
      ref={forwardedRef}
      id={id}
      ownerState={rootOwnerState}
      role="grid"
      className={className ? `${gridClasses.root} ${className}` : gridClasses.root}
      style={style}
      sx={sx}
      aria-label={ariaLabelProp ?? ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
      aria-rowcount={filteredRows.length + 1}
      aria-colcount={visibleLeafColumns.length}
      data-testid={dataTestId ?? 'datagrid-pro-root'}
      data-density={density}
      data-auto-height={autoHeight ? 'true' : 'false'}
      data-cell-selection={effectiveCellSelection ? 'true' : 'false'}
      data-col-virtualized={columnWindow.isVirtualized ? 'true' : 'false'}
      data-rendered-col-count={columnWindow.renderedCount}
      data-list-view={effectiveListView ? 'true' : 'false'}
      data-lazy-loading={isViewportLazy ? 'true' : 'false'}
      data-server-tree={isServerTreeMode ? 'true' : 'false'}
      data-sidebar-open={activeSidebarPanel ? 'true' : 'false'}
    >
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
          style={{ width: Math.max(totalWidth, 100) }}
          sx={{
            minWidth: '100%',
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
                  onColumnDragStart={handleColumnDragStart}
                  onColumnDragEnter={handleLiveColumnDragEnter}
                  onColumnDragEnd={handleColumnDragEnd}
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
                        <div
                          aria-hidden="true"
                          data-col-spacer="left"
                          style={{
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
                        <div
                          aria-hidden="true"
                          data-col-spacer="right"
                          style={{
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
                  <div
                    aria-hidden="true"
                    data-virtual-spacer="top"
                    style={{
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
                        columnSizing={effectiveColumnSizing}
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
                  <div
                    aria-hidden="true"
                    data-virtual-spacer="bottom"
                    style={{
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
    </GridRootStyles>
  );
}

const ForwardedDataGridPro = React.forwardRef(DataGridProInner);
ForwardedDataGridPro.displayName = 'DataGridPro';

export const DataGridPro = ForwardedDataGridPro as <
  R extends GridValidRowModel = GridValidRowModel,
>(
  props: DataGridProProps<R> & { ref?: React.Ref<HTMLDivElement> },
) => React.ReactElement | null;
