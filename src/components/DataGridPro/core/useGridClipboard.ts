import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type React from 'react';
import type {
  GridCellRange,
  GridCellRangeStats,
  GridColDef,
  GridEditHistoryChange,
  GridProcessCellPasteParams,
  GridRowGroupingColumnMode,
  GridRowId,
  GridValidRowModel,
} from '../types';
import {
  applyClipboardPasteMatrix,
  buildCellRangeClearUpdates,
  computeAutoFillUpdates,
  computeCellRangeStats,
  normalizeCellRange,
  parseTsvClipboardMatrix,
  serializeCellRangeToTsv,
  serializeCellsToTsv,
  type EditHistoryState,
} from './gridCore';
import type { DataGridReactTable } from './useDataGridPro';

export interface UseGridClipboardOptions<R extends GridValidRowModel> {
  effectiveCellSelection: boolean;
  pivotMode: boolean;
  hasHierarchy: boolean;
  rowGroupingModel: string[];
  rowGroupingColumnMode: GridRowGroupingColumnMode;
  paginationPageIndex: number;
  paginationPageSize: number;
  filteredRowsLength: number;
  renderRowsForMatrix: Array<R | null>;
  visibleColDefsForMatrix: Array<GridColDef<R> | undefined>;
  selectedIdsCount: number;
  table: DataGridReactTable<R>;
  getVisibleDataColDefs: () => GridColDef<R>[];
  canEditRowCell: (row: R, colDef: GridColDef<R>, rowId?: GridRowId) => boolean;
  resolveCanonicalRowId: (row: R, fallbackIndex: number) => GridRowId;
  processRowUpdate?: (newRow: R, oldRow: R) => R | Promise<R>;
  onProcessRowUpdateError?: (error: unknown) => void;
  splitClipboardPastedText?: (text: string) => string[][];
  processCellPaste?: (params: GridProcessCellPasteParams<R>) => unknown;
  onClipboardCopy?: (info: { rowCount: number; colCount: number }) => void;
  onClipboardPaste?: (info: {
    updatedRows: number;
    updatedCells: number;
  }) => void;
  onClipboardClear?: (info: {
    updatedRows: number;
    updatedCells: number;
  }) => void;
  onCellAutoFill?: (info: {
    updatedRows: number;
    updatedCells: number;
  }) => void;
  recordEditBatch: (label: string, changes: GridEditHistoryChange<R>[]) => void;
  editHistoryRef: React.MutableRefObject<EditHistoryState<R>>;
  handleUndo: () => Promise<void>;
  handleRedo: () => Promise<void>;
  isEditingAny: boolean;
}

export interface UseGridClipboardResult {
  cellRange: GridCellRange | null;
  setCellRange: React.Dispatch<React.SetStateAction<GridCellRange | null>>;
  fillPreviewRange: GridCellRange | null;
  setFillPreviewRange: React.Dispatch<React.SetStateAction<GridCellRange | null>>;
  isDraggingSelectionRef: React.MutableRefObject<boolean>;
  isFillDraggingRef: React.MutableRefObject<boolean>;
  fillSourceRangeRef: React.MutableRefObject<GridCellRange | null>;
  fillPreviewRangeRef: React.MutableRefObject<GridCellRange | null>;
  normalizedCellRange: ReturnType<typeof normalizeCellRange> | null;
  normalizedFillPreviewRange: ReturnType<typeof normalizeCellRange> | null;
  isMultiCellRange: boolean;
  cellRangeStats: GridCellRangeStats | null;
  commitAutoFill: (
    sourceRange: GridCellRange,
    targetRange: GridCellRange,
  ) => Promise<void>;
  handleClearCellRange: () => Promise<void>;
  handleGridClipboardCopy: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  handleGridClipboardPaste: (
    e: React.ClipboardEvent<HTMLDivElement>,
  ) => Promise<void>;
}

/**
 * Encapsulates Excel-style rectangular cell range selection, live range statistics,
 * drag fill-handle autofill, TSV clipboard copy/paste, Delete range clear, and
 * Ctrl+Z / Ctrl+Y history keyboard shortcuts.
 */
export function useGridClipboard<R extends GridValidRowModel>({
  effectiveCellSelection,
  pivotMode,
  hasHierarchy,
  rowGroupingModel,
  rowGroupingColumnMode,
  paginationPageIndex,
  paginationPageSize,
  filteredRowsLength,
  renderRowsForMatrix,
  visibleColDefsForMatrix,
  selectedIdsCount,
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
  isEditingAny,
}: UseGridClipboardOptions<R>): UseGridClipboardResult {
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
  useEffect(() => {
    setCellRange(null);
    setFillPreviewRange(null);
  }, [
    hasHierarchy,
    rowGroupingModel,
    rowGroupingColumnMode,
    paginationPageIndex,
    paginationPageSize,
    filteredRowsLength,
  ]);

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
        !isEditingAny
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

      if (selectedIdsCount > 0) {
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
      editHistoryRef,
      effectiveCellSelection,
      getVisibleDataColDefs,
      handleClearCellRange,
      handleRedo,
      handleUndo,
      isEditingAny,
      isMultiCellRange,
      onClipboardCopy,
      pivotMode,
      processRowUpdate,
      renderRowsForMatrix,
      selectedIdsCount,
      table,
      visibleColDefsForMatrix,
    ],
  );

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

  return {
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
    handleClearCellRange,
    handleGridClipboardCopy,
    handleGridClipboardPaste,
  };
}
