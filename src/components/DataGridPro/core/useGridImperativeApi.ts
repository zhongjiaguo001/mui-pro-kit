import { useEffect } from 'react';
import type { Row } from '@tanstack/react-table';
import type {
  GridAggregationModel,
  GridApiPro,
  GridColDef,
  GridColumnVisibilityModel,
  GridDataSourceCache,
  GridDensity,
  GridEditHistorySummary,
  GridExportOptions,
  GridFilterModel,
  GridPaginationModel,
  GridPersistedState,
  GridPreferencePanelsValueType,
  GridRowId,
  GridRowSelectionModel,
  GridSidebarPanel,
  GridSortModel,
  GridValidRowModel,
} from '../types';
import type { EditCommitNavigation } from '../components/GridEditCell';
import { applyRowUpdates, type GridEventBus } from './gridApiHelpers';
import { resolveRowId } from './gridCore';
import type { DataGridFeatures, DataGridReactTable } from './useDataGridPro';
import type { EditingCellState, EditingRowState } from './useGridEditing';

export interface UseGridImperativeApiOptions<R extends GridValidRowModel> {
  apiRef?: React.MutableRefObject<GridApiPro<R> | null>;
  exportState: () => GridPersistedState;
  restoreState: (state: Partial<GridPersistedState>) => void;
  getOrBuildRowByIdMap: () => Map<string, R>;
  effectiveSourceRows: readonly R[];
  lazyHydratedIndices: number[] | undefined;
  effectiveGetRowId?: (row: R) => GridRowId;
  effectiveRowCount: number | undefined;
  table: DataGridReactTable<R>;
  setRowSelectionModel: (model: GridRowSelectionModel) => void;
  selectRow: (id: GridRowId, isSelected?: boolean, resetSelection?: boolean) => void;
  isViewportLazy: boolean;
  setLazyRowMap: React.Dispatch<React.SetStateAction<Map<number, R>>>;
  hasDataSource: boolean;
  setDsRows: React.Dispatch<React.SetStateAction<R[]>>;
  onRowsUpdate?: (nextRows: R[]) => void;
  rows: R[];
  setInternalRowOverride: React.Dispatch<
    React.SetStateAction<{ baseRows: R[]; rows: R[] } | null>
  >;
  eventBusRef: React.MutableRefObject<GridEventBus>;
  effectiveColumnByFieldMap: ReadonlyMap<string, GridColDef<R>>;
  effectiveColumns: readonly GridColDef<R>[];
  getVisibleDataColDefs: () => GridColDef<R>[];
  setColumnVisibilityField: (field: string, visible: boolean) => void;
  setColumnVisibilityModel: (model: GridColumnVisibilityModel) => void;
  setColumnWidth: (field: string, width: number) => void;
  pinColumn: (field: string, side: 'left' | 'right' | false) => void;
  autosizeAllColumns: () => void;
  setFilterModel: (model: GridFilterModel) => void;
  setQuickFilterValues: (values: string[]) => void;
  setSortModel: (model: GridSortModel) => void;
  sortModel: GridSortModel;
  setPaginationModel: (model: GridPaginationModel) => void;
  setDensity: (density: GridDensity) => void;
  setRowGroupingModel: (model: string[]) => void;
  setAggregationModel: (model: GridAggregationModel) => void;
  handleShowFilterPanel: (targetColumnField?: string, anchorEl?: HTMLElement | null) => void;
  handleHideFilterPanel: () => void;
  handleShowColumnsPanel: (anchorEl?: HTMLElement | null) => void;
  handleHideColumnsPanel: () => void;
  handleShowPreferences: (newValue: GridPreferencePanelsValueType, anchorEl?: HTMLElement | null) => void;
  handleHidePreferences: () => void;
  setColumnsAnchor: React.Dispatch<React.SetStateAction<HTMLElement | null>>;
  setFilterAnchor: React.Dispatch<React.SetStateAction<HTMLElement | null>>;
  setActiveSidebarPanel: (panel: GridSidebarPanel | null) => void;
  setChartsPanelOpen: (open: boolean) => void;
  toggleChartsPanelSafe: () => void;
  handleExportCsv: (options?: boolean | GridExportOptions) => void;
  handleExportXlsx: (options?: boolean | GridExportOptions) => Promise<void>;
  handleExportJson: (options?: boolean | GridExportOptions) => Promise<void>;
  setPrintPreviewOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleUndo: () => Promise<void>;
  handleRedo: () => Promise<void>;
  getEditHistoryState: () => GridEditHistorySummary;
  scrollerRef: React.MutableRefObject<HTMLDivElement | null>;
  totalRenderedRows: number;
  rowHeight: number;
  focusCellAt: (rowIndex: number, colIndex: number) => void;
  allRenderEntries: ReadonlyArray<
    { kind: 'data'; row: { id: string } } | { kind: string }
  >;
  visualLeafColumns: ReadonlyArray<{ id: string }>;
  setEditingCell: React.Dispatch<React.SetStateAction<EditingCellState | null>>;
  setEditingRow: React.Dispatch<React.SetStateAction<EditingRowState | null>>;
  displayRows: readonly Row<DataGridFeatures, R>[];
  idLookup: ReadonlyMap<string, GridRowId>;
  canEditRowCell: (row: R, colDef: GridColDef<R>, rowIdOverride?: GridRowId) => boolean;
  startRowEditRef: React.MutableRefObject<
    (
      row: R,
      rowId: GridRowId,
      focusField: string,
      initialTypedValue?: string,
    ) => void
  >;
  commitRowEditRef: React.MutableRefObject<
    (
      row: R,
      draftsOverride?: Record<string, unknown>,
      rowIdx?: number,
      colIdx?: number,
      nav?: EditCommitNavigation,
      rowIdOverride?: GridRowId,
    ) => Promise<void>
  >;
  activeDataSourceCache: GridDataSourceCache<R> | null;
  setDsRetryTick: React.Dispatch<React.SetStateAction<number>>;
}

/**
 * Populates the MUI X-compatible imperative `apiRef.current` handle (`GridApiPro<R>`)
 * and resets it cleanly on unmount.
 */
export function useGridImperativeApi<R extends GridValidRowModel>({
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
  rowHeight,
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
}: UseGridImperativeApiOptions<R>): void {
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
          effectiveSourceRows as R[],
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
      getEditHistoryState,

      // Scrolling, Focus & Editing
      scrollToIndexes: ({ rowIndex, colIndex }) => {
        const el = scrollerRef.current;
        if (!el) return;
        if (typeof rowIndex === 'number') {
          const clampedRow = Math.max(
            0,
            Math.min(Math.max(0, totalRenderedRows - 1), rowIndex),
          );
          el.scrollTop = Math.max(0, clampedRow * rowHeight);
        }
        if (typeof rowIndex === 'number' && typeof colIndex === 'number') {
          requestAnimationFrame(() => focusCellAt(rowIndex, colIndex));
        }
      },
      setCellFocus: (id, field) => {
        const key = String(id);
        const rowIndex = allRenderEntries.findIndex(
          (entry) =>
            entry.kind === 'data' &&
            'row' in entry &&
            entry.row.id === key,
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
    commitRowEditRef,
    displayRows,
    effectiveColumnByFieldMap,
    effectiveColumns,
    effectiveGetRowId,
    effectiveRowCount,
    effectiveSourceRows,
    eventBusRef,
    exportState,
    focusCellAt,
    getEditHistoryState,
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
    rowHeight,
    rows,
    scrollerRef,
    selectRow,
    setActiveSidebarPanel,
    setAggregationModel,
    setChartsPanelOpen,
    setColumnVisibilityField,
    setColumnVisibilityModel,
    setColumnWidth,
    setColumnsAnchor,
    setDensity,
    setDsRetryTick,
    setDsRows,
    setEditingCell,
    setEditingRow,
    setFilterAnchor,
    setFilterModel,
    setInternalRowOverride,
    setLazyRowMap,
    setPaginationModel,
    setPrintPreviewOpen,
    setQuickFilterValues,
    setRowGroupingModel,
    setRowSelectionModel,
    setSortModel,
    sortModel,
    startRowEditRef,
    table,
    toggleChartsPanelSafe,
    totalRenderedRows,
    visualLeafColumns,
  ]);
}
