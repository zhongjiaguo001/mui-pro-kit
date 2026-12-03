import { useCallback, useEffect, useRef, useState } from 'react';
import type { Row } from '@tanstack/react-table';
import {
  GridCellModes,
  GridRowModes,
  type GridCellModesModel,
  type GridColDef,
  type GridEditHistoryChange,
  type GridEditMode,
  type GridRowId,
  type GridRowModesModel,
  type GridValidRowModel,
} from '../types';
import type { EditCommitNavigation } from '../components/GridEditCell';
import {
  applyValueSetter,
  evaluateEditCellValidation,
  resolveCellValue,
  validateAndMergeRowEdits,
} from './gridCore';
import type { GridEventBus } from './gridApiHelpers';
import { useLatest } from './reactHooks';
import type { DataGridFeatures } from './useDataGridPro';

export interface EditingCellState {
  rowId: GridRowId;
  field: string;
  initialTypedValue?: string;
}

export interface EditingRowState {
  rowId: GridRowId;
  focusField: string;
  initialTypedValue?: string;
  drafts: Record<string, unknown>;
}

export interface UseGridEditingOptions<R extends GridValidRowModel> {
  editMode: GridEditMode;
  cellModesModel?: GridCellModesModel;
  onCellModesModelChange?: (model: GridCellModesModel) => void;
  rowModesModel?: GridRowModesModel;
  onRowModesModelChange?: (model: GridRowModesModel) => void;
  effectiveColumns: GridColDef<R>[];
  displayRows: readonly Row<DataGridFeatures, R>[];
  idLookup: ReadonlyMap<string, GridRowId>;
  canEditRowCell: (row: R, colDef: GridColDef<R>, rowIdOverride?: GridRowId) => boolean;
  resolveCanonicalRowId: (row: R, fallbackIdx: number) => GridRowId;
  processRowUpdate?: (newRow: R, oldRow: R) => R | Promise<R>;
  onProcessRowUpdateError?: (error: unknown) => void;
  recordEditBatch: (label: string, changes: GridEditHistoryChange<R>[]) => void;
  focusCellAt: (rowIndex: number, colIndex: number) => void;
  totalRenderedRows: number;
  eventBusRef: React.MutableRefObject<GridEventBus>;
}

export interface UseGridEditingResult<R extends GridValidRowModel> {
  editingCell: EditingCellState | null;
  setEditingCell: React.Dispatch<React.SetStateAction<EditingCellState | null>>;
  editingRow: EditingRowState | null;
  setEditingRow: React.Dispatch<React.SetStateAction<EditingRowState | null>>;
  handleCommitCellEdit: (
    row: R,
    colDef: GridColDef<R>,
    rawNextValue: unknown,
    rowIdx: number,
    colIdx: number,
    totalCols: number,
    nav: EditCommitNavigation,
    rowIdOverride?: GridRowId,
  ) => Promise<void>;
  startRowEdit: (
    row: R,
    rowId: GridRowId,
    focusField: string,
    initialTypedValue?: string,
  ) => void;
  commitRowEdit: (
    row: R,
    draftsOverride?: Record<string, unknown>,
    rowIdx?: number,
    colIdx?: number,
    nav?: EditCommitNavigation,
    rowIdOverride?: GridRowId,
  ) => Promise<void>;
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
}

/**
 * Manages inline cell editing (`editMode="cell"`), full-row editing (`editMode="row"`),
 * validation/persistence via `processRowUpdate`, edit history recording, and bidirectional
 * controlled `cellModesModel` / `rowModesModel` synchronization.
 */
export function useGridEditing<R extends GridValidRowModel>({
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
}: UseGridEditingOptions<R>): UseGridEditingResult<R> {
  const [editingCell, setEditingCell] = useState<EditingCellState | null>(null);
  const [editingRow, setEditingRow] = useState<EditingRowState | null>(null);

  useEffect(() => {
    setEditingCell(null);
    setEditingRow(null);
  }, [editMode]);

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
          focusCellAt(
            Math.min(Math.max(0, totalRenderedRows - 1), rowIdx + 1),
            colIdx,
          );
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
  }, [editingCellRowId, editingCellField, eventBusRef, onCellModesModelChange]);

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
  }, [editingRowId, editingRowFocusField, eventBusRef, onRowModesModelChange]);

  return {
    editingCell,
    setEditingCell,
    editingRow,
    setEditingRow,
    handleCommitCellEdit,
    startRowEdit,
    commitRowEdit,
    startRowEditRef,
    commitRowEditRef,
  };
}
