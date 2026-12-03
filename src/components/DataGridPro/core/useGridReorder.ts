import { useCallback, useRef, useState } from 'react';
import type {
  GridRowId,
  GridRowOrderChangeParams,
  GridValidRowModel,
} from '../types';
import { resolveRowId } from './gridCore';

export interface RowDropTarget {
  rowId: GridRowId;
  position: 'before' | 'after';
}

export interface UseGridReorderOptions<R extends GridValidRowModel> {
  rows: readonly R[];
  getRowId?: (row: R) => GridRowId;
  isSortedOrFiltered: boolean;
  onRowOrderChange?: (params: GridRowOrderChangeParams<R>) => void;
  swapColumns: (sourceField: string, targetField: string) => void;
}

export interface UseGridReorderResult {
  draggedField: string | null;
  setDraggedField: React.Dispatch<React.SetStateAction<string | null>>;
  draggedRowId: GridRowId | null;
  setDraggedRowId: React.Dispatch<React.SetStateAction<GridRowId | null>>;
  draggedRowIdRef: React.MutableRefObject<GridRowId | null>;
  rowDropTarget: RowDropTarget | null;
  setRowDropTarget: React.Dispatch<React.SetStateAction<RowDropTarget | null>>;
  handleRowReorderDrop: (
    targetRowId: GridRowId,
    position: 'before' | 'after',
    fallbackDraggedId?: string,
  ) => void;
  handleColumnDragStart: (field: string) => void;
  handleLiveColumnDragEnter: (targetField: string) => void;
  handleColumnDragEnd: () => void;
}

/**
 * Manages live column drag-reordering (with swap cooldown to prevent width-mismatch jitter)
 * and row drag-reordering state + drop resolution for DataGridPro.
 */
export function useGridReorder<R extends GridValidRowModel>({
  rows,
  getRowId,
  isSortedOrFiltered,
  onRowOrderChange,
  swapColumns,
}: UseGridReorderOptions<R>): UseGridReorderResult {
  const [draggedField, setDraggedField] = useState<string | null>(null);
  const lastSwapRef = useRef<{ target: string; ts: number }>({
    target: '',
    ts: 0,
  });

  const [draggedRowId, setDraggedRowId] = useState<GridRowId | null>(null);
  const draggedRowIdRef = useRef<GridRowId | null>(null);
  const [rowDropTarget, setRowDropTarget] = useState<RowDropTarget | null>(null);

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

  const handleColumnDragStart = useCallback((field: string) => {
    lastSwapRef.current = { target: '', ts: 0 };
    setDraggedField(field);
  }, []);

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

  const handleColumnDragEnd = useCallback(() => {
    setDraggedField(null);
    lastSwapRef.current = { target: '', ts: 0 };
  }, []);

  return {
    draggedField,
    setDraggedField,
    draggedRowId,
    setDraggedRowId,
    draggedRowIdRef,
    rowDropTarget,
    setRowDropTarget,
    handleRowReorderDrop,
    handleColumnDragStart,
    handleLiveColumnDragEnter,
    handleColumnDragEnd,
  };
}
