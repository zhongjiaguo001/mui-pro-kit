import { useCallback, useRef, useState } from 'react';
import type {
  GridEditHistoryChange,
  GridEditHistorySummary,
  GridValidRowModel,
} from '../types';
import {
  createEditHistoryState,
  pushEditHistoryEntry,
  redoEditHistory,
  undoEditHistory,
  type EditHistoryState,
} from './gridCore';

export interface UseGridEditHistoryOptions<R extends GridValidRowModel> {
  processRowUpdate?: (newRow: R, oldRow: R) => R | Promise<R>;
  onProcessRowUpdateError?: (error: unknown) => void;
  onUndoRedo?: (info: {
    action: 'undo' | 'redo';
    rowCount: number;
    label: string;
  }) => void;
  pivotMode: boolean;
  maxEntries?: number;
}

export interface UseGridEditHistoryResult<R extends GridValidRowModel> {
  editHistory: EditHistoryState<R>;
  editHistoryRef: React.MutableRefObject<EditHistoryState<R>>;
  recordEditBatch: (label: string, changes: GridEditHistoryChange<R>[]) => void;
  handleUndo: () => Promise<void>;
  handleRedo: () => Promise<void>;
  getEditHistoryState: () => GridEditHistorySummary;
}

/**
 * Manages atomic Undo / Redo edit history stacks across cell edits,
 * full-row edits, clipboard pastes, range clears, and fill-handle autofills.
 */
export function useGridEditHistory<R extends GridValidRowModel>({
  processRowUpdate,
  onProcessRowUpdateError,
  onUndoRedo,
  pivotMode,
  maxEntries = 50,
}: UseGridEditHistoryOptions<R>): UseGridEditHistoryResult<R> {
  const [editHistory, setEditHistory] = useState<EditHistoryState<R>>(() =>
    createEditHistoryState<R>(maxEntries),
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

  const getEditHistoryState = useCallback<() => GridEditHistorySummary>(
    () => ({
      canUndo: editHistoryRef.current.past.length > 0,
      canRedo: editHistoryRef.current.future.length > 0,
      pastCount: editHistoryRef.current.past.length,
      futureCount: editHistoryRef.current.future.length,
    }),
    [],
  );

  return {
    editHistory,
    editHistoryRef,
    recordEditBatch,
    handleUndo,
    handleRedo,
    getEditHistoryState,
  };
}
