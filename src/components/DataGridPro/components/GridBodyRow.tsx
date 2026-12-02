import React from 'react';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Collapse from '@mui/material/Collapse';
import IconButton from '@mui/material/IconButton';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { alpha } from '@mui/material/styles';
import CheckIcon from '@mui/icons-material/Check';
import CloseIcon from '@mui/icons-material/Close';
import KeyboardArrowRightIcon from '@mui/icons-material/KeyboardArrowRight';
import type { Cell, Column, Row } from '@tanstack/react-table';
import type {
  DataGridProProps,
  GridCellRange,
  GridColDef,
  GridEditMode,
  GridPinnedColumnsSectionSeparator,
  GridRowGroupingColumnMode,
  GridRowId,
  GridValidRowModel,
} from '../types';
import {
  GRID_CHECKBOX_SELECTION_FIELD,
  GRID_DETAIL_PANEL_TOGGLE_FIELD,
  GRID_REORDER_COL_FIELD,
  getCellRangeEdges,
  getDefaultAlignForType,
  isCellInRange,
  isHierarchyColId,
  normalizeCellRange,
  resolveRowHeightConfig,
  type DensityMetrics,
  type PinnedColumnLayout,
  type TreeFlatRow,
} from '../core/gridCore';
import type { VirtualColumnWindow } from '../core/columnVirtualizer';
import { computeColSpanRow } from '../core/spanEngine';
import type { ServerTreeDisplayRow } from '../core/serverTreeEngine';
import type { GridEventBus } from '../core/gridApiHelpers';
import type { ColumnMetaExt, DataGridFeatures } from '../core/useDataGridPro';
import type { DataGridPaletteTokens } from '../gridStaticStyles';
import type { CellContextMenuState } from './GridCellContextMenu';
import { GridActionsCell } from './GridActionsCellItem';
import { GridEditCell, type EditCommitNavigation } from './GridEditCell';

export interface GridEditingRowState {
  rowId: GridRowId;
  focusField: string;
  initialTypedValue?: string;
  drafts: Record<string, unknown>;
}

export interface GridBodyRowActions<R extends GridValidRowModel> {
  columns: GridColDef<R>[];
  rowGroupingModel: string[];
  hasTreeData: boolean;
  displayRows: Row<DataGridFeatures, R>[];
  allRenderEntriesCount: number;
  findLastDataRowIndex: (minRow: number) => number;
  orderedVisibleDataRowIds: string[];
  cellRange: GridCellRange | null;
  editingRow: GridEditingRowState | null;
  draggedRowId: GridRowId | null;
  draggedRowIdRef: React.MutableRefObject<GridRowId | null>;
  lastCheckedRowIdRef: React.MutableRefObject<string | null>;
  shiftClickHandledRef: React.MutableRefObject<boolean>;
  isDraggingSelectionRef: React.MutableRefObject<boolean>;
  isFillDraggingRef: React.MutableRefObject<boolean>;
  fillSourceRangeRef: React.MutableRefObject<GridCellRange | null>;
  fillPreviewRangeRef: React.MutableRefObject<GridCellRange | null>;
  eventBus: GridEventBus;
  attachRowDragGhost: (
    e: React.DragEvent<HTMLElement>,
    label: string,
    palette: DataGridPaletteTokens,
  ) => void;
  onRowClick?: (row: R, id: GridRowId) => void;
  onRowDoubleClick?: (params: { id: GridRowId; row: R }) => void;
  onCellClick?: DataGridProProps<R>['onCellClick'];
  onCellDoubleClick?: DataGridProProps<R>['onCellDoubleClick'];
  onToggleServerTreeNode: (node: ServerTreeDisplayRow<R>) => Promise<void>;
  toggleDetailPanel: (rowId: GridRowId) => void;
  selectRowRange: (
    orderedRowIds: string[],
    anchorId: string,
    targetId: string,
    nextSelected: boolean,
  ) => void;
  handleRowReorderDrop: (
    targetRowId: GridRowId,
    position: 'before' | 'after',
    fallbackDraggedId?: string,
  ) => void;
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
  focusCellAt: (rowIdx: number, colIdx: number) => void;
  setEditingCell: React.Dispatch<
    React.SetStateAction<{
      rowId: GridRowId;
      field: string;
      initialTypedValue?: string;
    } | null>
  >;
  setEditingRow: React.Dispatch<React.SetStateAction<GridEditingRowState | null>>;
  setCellRange: React.Dispatch<React.SetStateAction<GridCellRange | null>>;
  setFillPreviewRange: React.Dispatch<React.SetStateAction<GridCellRange | null>>;
  setCellContextMenu: React.Dispatch<
    React.SetStateAction<CellContextMenuState | null>
  >;
  setDraggedRowId: React.Dispatch<React.SetStateAction<GridRowId | null>>;
  setRowDropTarget: React.Dispatch<
    React.SetStateAction<{
      rowId: GridRowId;
      position: 'before' | 'after';
    } | null>
  >;
  commitAutoFill: (
    sourceRange: GridCellRange,
    targetRange: GridCellRange,
  ) => Promise<void>;
}

export interface GridLazySkeletonRowProps<R extends GridValidRowModel> {
  absIndex: number;
  rowHeight: number;
  visualLeafColumns: Column<DataGridFeatures, R, unknown>[];
}

function GridLazySkeletonRowInner<R extends GridValidRowModel>({
  absIndex,
  rowHeight,
  visualLeafColumns,
}: GridLazySkeletonRowProps<R>) {
  return (
    <Box
      role="row"
      className="MuiDataGrid-row MuiDataGrid-row--skeleton"
      data-rowindex={absIndex}
      data-skeleton-row="true"
      sx={{
        display: 'flex',
        alignItems: 'center',
        width: '100%',
        height: rowHeight,
        borderBottom: '1px solid var(--DataGrid-rowBorderColor, #E0E0E0)',
        bgcolor: 'var(--DataGrid-containerBackground, #FFFFFF)',
      }}
    >
      {visualLeafColumns.map((col, cIdx) => {
        const w = col.getSize();
        return (
          <Box
            key={`skel-cell-${absIndex}-${col.id}`}
            role="gridcell"
            sx={{
              width: w,
              minWidth: w,
              maxWidth: w,
              px: 1.25,
              display: 'flex',
              alignItems: 'center',
              boxSizing: 'border-box',
            }}
          >
            <Skeleton
              variant="rounded"
              height={14}
              width={`${52 + ((absIndex * 17 + cIdx * 23) % 34)}%`}
              sx={{ borderRadius: '3px' }}
            />
          </Box>
        );
      })}
    </Box>
  );
}

export const GridLazySkeletonRow = React.memo(
  GridLazySkeletonRowInner,
) as typeof GridLazySkeletonRowInner;

interface GridBodyCellProps<R extends GridValidRowModel> {
  cell: Cell<DataGridFeatures, R, unknown>;
  row: Row<DataGridFeatures, R>;
  rowOriginal: R;
  rowId: GridRowId;
  rowIndex: number;
  colIndex: number;
  colId: string;
  colDef: GridColDef<R> | undefined;
  totalVisibleCols: number;
  totalRenderedRows: number;
  colSpanCount: number;
  cellRenderWidth: number;
  rowSpanVal: number;
  isSelected: boolean;
  canSelectRow: boolean;
  isExpanded: boolean;
  isRowInEditMode: boolean;
  isEditing: boolean;
  editValue: unknown;
  initialTypedValue: string | undefined;
  autoFocusEdit: boolean;
  isEditable: boolean;
  isCellEditLocked: boolean;
  isColumnBeingDragged: boolean;
  isInRangeHighlight: boolean;
  isSingleSelectedCell: boolean;
  rangeEdgeTop: boolean;
  rangeEdgeRight: boolean;
  rangeEdgeBottom: boolean;
  rangeEdgeLeft: boolean;
  isInFillPreview: boolean;
  fillEdgeTop: boolean;
  fillEdgeRight: boolean;
  fillEdgeBottom: boolean;
  fillEdgeLeft: boolean;
  isFillHandleCorner: boolean;
  pinnedSide: 'left' | 'right' | false;
  pinnedOffset: number;
  isLeftBoundary: boolean;
  isRightBoundary: boolean;
  isScrolledLeft: boolean;
  isScrolledRight: boolean;
  pinnedColumnsSectionSeparator: GridPinnedColumnsSectionSeparator;
  showCellVerticalBorder: boolean;
  rowBg: string;
  rowHeightIsAuto: boolean;
  densityRowHeight: number;
  densityCellPaddingX: number;
  densityFontSize: number;
  gridPalette: DataGridPaletteTokens;
  treeLeafNode: TreeFlatRow<R> | undefined;
  serverTreeNode: ServerTreeDisplayRow<R> | undefined;
  isFirstDataCol: boolean;
  hasRowGrouping: boolean;
  rowGroupingColumnMode: GridRowGroupingColumnMode;
  isSortedOrFiltered: boolean;
  disableMultipleRowSelection: boolean;
  effectiveCellSelection: boolean;
  pivotMode: boolean;
  editMode: GridEditMode;
  rawValue: unknown;
  formattedValue: string;
  customCellClassName: string;
  moreActionsLabel: string;
  actionsRef: { readonly current: GridBodyRowActions<R> };
}

function GridBodyCellInner<R extends GridValidRowModel>(
  props: GridBodyCellProps<R>,
) {
  const {
    row,
    rowOriginal,
    rowId,
    rowIndex,
    colIndex,
    colId,
    colDef,
    totalVisibleCols,
    totalRenderedRows,
    colSpanCount,
    cellRenderWidth,
    rowSpanVal,
    isSelected,
    canSelectRow,
    isExpanded,
    isRowInEditMode,
    isEditing,
    editValue,
    initialTypedValue,
    autoFocusEdit,
    isEditable,
    isCellEditLocked,
    isColumnBeingDragged,
    isInRangeHighlight,
    isSingleSelectedCell,
    rangeEdgeTop,
    rangeEdgeRight,
    rangeEdgeBottom,
    rangeEdgeLeft,
    isInFillPreview,
    fillEdgeTop,
    fillEdgeRight,
    fillEdgeBottom,
    fillEdgeLeft,
    isFillHandleCorner,
    pinnedSide,
    pinnedOffset,
    isLeftBoundary,
    isRightBoundary,
    isScrolledLeft,
    isScrolledRight,
    pinnedColumnsSectionSeparator,
    showCellVerticalBorder,
    rowBg,
    rowHeightIsAuto,
    densityRowHeight,
    densityCellPaddingX,
    densityFontSize,
    gridPalette,
    treeLeafNode,
    serverTreeNode,
    isFirstDataCol,
    hasRowGrouping,
    rowGroupingColumnMode,
    isSortedOrFiltered,
    disableMultipleRowSelection,
    effectiveCellSelection,
    pivotMode,
    editMode,
    rawValue,
    formattedValue,
    customCellClassName,
    moreActionsLabel,
    actionsRef,
  } = props;

  if (rowSpanVal === 0) {
    return (
      <div
        role="gridcell"
        aria-hidden="true"
        data-field={colId}
        data-row-index={rowIndex}
        data-col-index={colIndex}
        data-row-spanned="true"
        style={{
          width: cellRenderWidth,
          minWidth: cellRenderWidth,
          maxWidth: cellRenderWidth,
          height: '100%',
          flexShrink: 0,
          pointerEvents: 'none',
          boxSizing: 'border-box',
        }}
      />
    );
  }

  const isRowSpanAnchor = rowSpanVal > 1;
  const isCheckboxCol = colId === GRID_CHECKBOX_SELECTION_FIELD;
  const isReorderCol = colId === GRID_REORDER_COL_FIELD;
  const isDetailToggleCol = colId === GRID_DETAIL_PANEL_TOGGLE_FIELD;
  const isHierarchyCol = isHierarchyColId(colId);
  const isUtilityCol = isCheckboxCol || isReorderCol || isDetailToggleCol;
  const isSelectableDataCell =
    !isUtilityCol && !isHierarchyCol && colDef?.type !== 'actions';

  const rangeBorderShadows: string[] = [];
  if (isInRangeHighlight) {
    if (rangeEdgeTop) {
      rangeBorderShadows.push(`inset 0 1px 0 0 ${gridPalette.primary}`);
    }
    if (rangeEdgeRight) {
      rangeBorderShadows.push(`inset -1px 0 0 0 ${gridPalette.primary}`);
    }
    if (rangeEdgeBottom) {
      rangeBorderShadows.push(`inset 0 -1px 0 0 ${gridPalette.primary}`);
    }
    if (rangeEdgeLeft) {
      rangeBorderShadows.push(`inset 1px 0 0 0 ${gridPalette.primary}`);
    }
  } else if (isSingleSelectedCell) {
    rangeBorderShadows.push(`inset 0 0 0 1.5px ${gridPalette.primary}`);
  }
  const rangeBoxShadow =
    rangeBorderShadows.length > 0 ? rangeBorderShadows.join(', ') : undefined;

  const isPinned = pinnedSide !== false;
  const showPinnedBorder =
    pinnedColumnsSectionSeparator === 'border-and-shadow' ||
    pinnedColumnsSectionSeparator === 'border';
  const showPinnedShadow =
    pinnedColumnsSectionSeparator === 'border-and-shadow' ||
    pinnedColumnsSectionSeparator === 'shadow';
  const hasLeftSectionBorder = isLeftBoundary && showPinnedBorder;
  const hasRightSectionBorder = isRightBoundary && showPinnedBorder;
  const isPinnedBoundary = isLeftBoundary || isRightBoundary;

  const align = colDef?.align ?? getDefaultAlignForType(colDef?.type);
  const isTabular = colDef?.type === 'number' || colDef?.type === 'date';

  const contentJustify = isUtilityCol
    ? 'center'
    : align === 'right'
      ? 'flex-end'
      : align === 'center'
        ? 'center'
        : 'flex-start';

  const cellContent =
    isEditing && colDef ? (
      <GridEditCell
        row={rowOriginal}
        rowId={rowId}
        value={editValue}
        initialTypedValue={initialTypedValue}
        colDef={colDef}
        fontSize={densityFontSize}
        mode={isRowInEditMode ? 'row' : 'cell'}
        autoFocus={autoFocusEdit}
        onDraftChange={
          isRowInEditMode
            ? (nextDraftVal) => {
                actionsRef.current.setEditingRow((prev) =>
                  prev && prev.rowId === rowId
                    ? {
                        ...prev,
                        drafts: {
                          ...prev.drafts,
                          [colId]: nextDraftVal,
                        },
                      }
                    : prev,
                );
              }
            : undefined
        }
        onCommit={(nextVal, nav) => {
          const actions = actionsRef.current;
          if (isRowInEditMode) {
            const mergedDrafts = {
              ...(actions.editingRow?.drafts ?? {}),
              [colId]: nextVal,
            };
            void actions.commitRowEdit(
              rowOriginal,
              mergedDrafts,
              rowIndex,
              colIndex,
              nav,
              rowId,
            );
          } else {
            void actions.handleCommitCellEdit(
              rowOriginal,
              colDef,
              nextVal,
              rowIndex,
              colIndex,
              totalVisibleCols,
              nav,
              rowId,
            );
          }
        }}
        onCancel={() => {
          const actions = actionsRef.current;
          if (isRowInEditMode) {
            actions.setEditingRow(null);
          } else {
            actions.setEditingCell(null);
          }
          requestAnimationFrame(() => actions.focusCellAt(rowIndex, colIndex));
        }}
      />
    ) : isCheckboxCol ? (
      <label
        className={`MuiDataGrid-checkboxWrap${
          isSelected ? ' MuiDataGrid-checkboxWrap--checked' : ''
        }${!canSelectRow ? ' MuiDataGrid-checkboxWrap--disabled' : ''}`}
        onClick={(e) => {
          e.stopPropagation();
          if (!canSelectRow) return;
          const actions = actionsRef.current;
          if (
            !disableMultipleRowSelection &&
            e.shiftKey &&
            actions.lastCheckedRowIdRef.current
          ) {
            e.preventDefault();
            actions.shiftClickHandledRef.current = true;
            actions.selectRowRange(
              actions.orderedVisibleDataRowIds,
              actions.lastCheckedRowIdRef.current,
              row.id,
              !isSelected,
            );
            actions.lastCheckedRowIdRef.current = row.id;
            requestAnimationFrame(() => {
              actions.shiftClickHandledRef.current = false;
            });
          }
        }}
      >
        <input
          type="checkbox"
          className="MuiDataGrid-checkboxInput"
          checked={isSelected}
          disabled={!canSelectRow}
          aria-label={
            canSelectRow
              ? `选择行 ${rowId}`
              : `行 ${rowId} 已锁定不可选择`
          }
          onChange={(e) => {
            const actions = actionsRef.current;
            if (!canSelectRow || actions.shiftClickHandledRef.current) return;
            row.toggleSelected(e.target.checked);
            actions.lastCheckedRowIdRef.current = row.id;
          }}
        />
        <svg
          className="MuiDataGrid-checkboxSvg"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          {isSelected ? (
            <path d="M19 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.11 0 2-.9 2-2V5c0-1.1-.89-2-2-2zm-9 14l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
          ) : (
            <path d="M19 5v14H5V5h14m0-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2z" />
          )}
        </svg>
      </label>
    ) : isReorderCol ? (
      <div
        role="button"
        className={`MuiDataGrid-dragHandle${
          isSortedOrFiltered ? ' MuiDataGrid-dragHandle--disabled' : ''
        }`}
        title={
          isSortedOrFiltered
            ? '排序或筛选生效时暂不支持拖拽排序'
            : '拖拽调整行顺序'
        }
        aria-label={`拖拽调整行 ${rowId} 顺序`}
        draggable={!isSortedOrFiltered}
        onClick={(e) => e.stopPropagation()}
        onDragStart={(e) => {
          if (isSortedOrFiltered) {
            e.preventDefault();
            return;
          }
          const actions = actionsRef.current;
          e.stopPropagation();
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', String(rowId));
          const firstCol = actions.columns[0];
          const label = firstCol
            ? `${rowOriginal[firstCol.field] ?? rowId}`
            : String(rowId);
          actions.attachRowDragGhost(e, label, gridPalette);
          actions.draggedRowIdRef.current = rowId;
          actions.setDraggedRowId(rowId);
        }}
        onDragEnd={() => {
          const actions = actionsRef.current;
          actions.draggedRowIdRef.current = null;
          actions.setDraggedRowId(null);
          actions.setRowDropTarget(null);
        }}
      >
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M11 18c0 1.1-.9 2-2 2s-2-.9-2-2 .9-2 2-2 2 .9 2 2zm-2-8c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm6 4c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z" />
        </svg>
      </div>
    ) : isDetailToggleCol ? (
      <button
        type="button"
        className="MuiDataGrid-detailToggleBtn"
        aria-label={
          isExpanded ? `收起行 ${rowId} 明细` : `展开行 ${rowId} 明细`
        }
        aria-expanded={isExpanded}
        onClick={(e) => {
          e.stopPropagation();
          actionsRef.current.toggleDetailPanel(rowId);
        }}
      >
        <svg
          className="MuiDataGrid-detailToggleIcon"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path d="M8.59 16.59 13.17 12 8.59 7.41 10 6l6 6-6 6z" />
        </svg>
      </button>
    ) : isHierarchyCol ? (
      hasRowGrouping && rowGroupingColumnMode === 'multiple' ? null : (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            pl: `${(treeLeafNode?.depth ?? 0) * 24 + 28}px`,
            minWidth: 0,
            width: '100%',
          }}
        >
          <Typography
            component="span"
            noWrap
            className="font-mono-tabular"
            sx={{
              fontSize: `${densityFontSize}px`,
              color: gridPalette.textPrimary,
            }}
          >
            {treeLeafNode?.label ?? String(rowId)}
          </Typography>
        </Box>
      )
    ) : colDef?.type === 'actions' && colDef.getActions ? (
      <GridActionsCell
        rowId={rowId}
        items={colDef.getActions({
          id: rowId,
          row: rowOriginal,
        })}
        moreMenuLabel={moreActionsLabel}
      />
    ) : colDef?.renderCell ? (
      colDef.renderCell({
        id: rowId,
        field: colId,
        value: rawValue,
        formattedValue,
        row: rowOriginal,
        colDef,
      })
    ) : colDef?.type === 'boolean' ? (
      rawValue ? (
        <CheckIcon
          aria-label="是"
          sx={{ fontSize: 18, color: gridPalette.textSecondary }}
        />
      ) : (
        <CloseIcon
          aria-label="否"
          sx={{ fontSize: 18, color: gridPalette.textDisabled }}
        />
      )
    ) : (
      <span
        title={
          isCellEditLocked
            ? `${formattedValue}（当前行此字段已锁定，不可编辑）`
            : isEditable
              ? `${formattedValue}（双击或直接键入编辑）`
              : formattedValue
        }
        className={
          'MuiDataGrid-cellText' +
          (rowHeightIsAuto ? ' MuiDataGrid-cellText--wrap' : '') +
          (isCellEditLocked ? ' MuiDataGrid-cellText--locked' : '') +
          (isTabular ? ' MuiDataGrid-cellText--tabular tabular-nums' : '')
        }
      >
        {formattedValue}
      </span>
    );

  const isSyntheticServerGroupRow = Boolean(
    serverTreeNode &&
      (rowOriginal as Record<string, unknown>).__isServerTreeGroup,
  );
  const renderedCellContent =
    isSyntheticServerGroupRow &&
    (colId === GRID_DETAIL_PANEL_TOGGLE_FIELD ||
      colDef?.type === 'actions') ? null : serverTreeNode && isFirstDataCol ? (
      <Box
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 0.5,
          pl: `${serverTreeNode.depth * 20}px`,
          minWidth: 0,
          width: '100%',
        }}
      >
        {serverTreeNode.hasChildren ? (
          <IconButton
            size="small"
            aria-label={
              serverTreeNode.isExpanded
                ? `收起节点 ${serverTreeNode.groupKey}`
                : `展开节点 ${serverTreeNode.groupKey}`
            }
            data-server-tree-toggle={serverTreeNode.pathKey}
            onClick={(e) => {
              e.stopPropagation();
              void actionsRef.current.onToggleServerTreeNode(serverTreeNode);
            }}
            sx={{
              p: 0.25,
              color: gridPalette.primary,
              flexShrink: 0,
            }}
          >
            {serverTreeNode.isLoading ? (
              <CircularProgress size={14} thickness={5} />
            ) : (
              <KeyboardArrowRightIcon
                sx={{
                  fontSize: 18,
                  transform: serverTreeNode.isExpanded
                    ? 'rotate(90deg)'
                    : 'rotate(0deg)',
                  transition: 'transform 140ms ease',
                }}
              />
            )}
          </IconButton>
        ) : (
          <Box sx={{ width: 22, flexShrink: 0 }} />
        )}
        <Box
          sx={{
            minWidth: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            fontWeight: serverTreeNode.hasChildren ? 600 : undefined,
          }}
        >
          {cellContent}
        </Box>
      </Box>
    ) : (
      cellContent
    );

  const needsVisibleOverflow = isPinnedBoundary || isFillHandleCorner;

  const cellStyle: React.CSSProperties = {
    width: cellRenderWidth,
    minWidth: cellRenderWidth,
    maxWidth: cellRenderWidth,
    height: isRowSpanAnchor
      ? rowSpanVal * densityRowHeight
      : rowHeightIsAuto
        ? 'auto'
        : '100%',
    paddingTop: rowHeightIsAuto && !isUtilityCol && !isEditing ? 8 : 0,
    paddingBottom: rowHeightIsAuto && !isUtilityCol && !isEditing ? 8 : 0,
    paddingLeft: isUtilityCol ? 0 : densityCellPaddingX,
    paddingRight: isUtilityCol ? 0 : densityCellPaddingX,
    justifyContent: contentJustify,
    borderRight:
      isInFillPreview && fillEdgeRight
        ? `1.5px dashed ${gridPalette.primary}`
        : showCellVerticalBorder || hasLeftSectionBorder || isRowSpanAnchor
          ? '1px solid var(--DataGrid-rowBorderColor, #E0E0E0)'
          : 'none',
    borderLeft:
      isInFillPreview && fillEdgeLeft
        ? `1.5px dashed ${gridPalette.primary}`
        : hasRightSectionBorder || isRowSpanAnchor
          ? '1px solid var(--DataGrid-rowBorderColor, #E0E0E0)'
          : 'none',
    borderTop:
      isInFillPreview && fillEdgeTop
        ? `1.5px dashed ${gridPalette.primary}`
        : undefined,
    borderBottom:
      isInFillPreview && fillEdgeBottom
        ? `1.5px dashed ${gridPalette.primary}`
        : isRowSpanAnchor
          ? '1px solid var(--DataGrid-rowBorderColor, #E0E0E0)'
          : undefined,
    overflow: needsVisibleOverflow ? 'visible' : 'hidden',
    userSelect: effectiveCellSelection && !isEditing ? 'none' : undefined,
  };
  if (isPinned) {
    cellStyle.position = 'sticky';
    if (pinnedSide === 'left') {
      cellStyle.left = pinnedOffset;
    } else {
      cellStyle.right = pinnedOffset;
    }
    cellStyle.zIndex = isEditing ? 6 : isFillHandleCorner ? 7 : 5;
    cellStyle.backgroundColor = isEditing
      ? 'var(--DataGrid-pinnedBackground, #FFFFFF)'
      : isInRangeHighlight
        ? gridPalette.cellRangePinnedBg
        : isInFillPreview
          ? gridPalette.cellFillPreviewPinnedBg
          : isColumnBeingDragged
            ? gridPalette.cellDragColumnPinnedBg
            : isRowSpanAnchor
              ? 'var(--DataGrid-pinnedBackground, #FFFFFF)'
              : rowBg;
  } else if (isRowSpanAnchor) {
    cellStyle.position = 'relative';
    cellStyle.zIndex = isEditing ? 3 : 2;
    cellStyle.backgroundColor = 'var(--DataGrid-containerBackground, #FFFFFF)';
    cellStyle.alignSelf = 'flex-start';
  } else if (isEditing) {
    cellStyle.position = 'relative';
    cellStyle.zIndex = 1;
    cellStyle.backgroundColor = 'var(--DataGrid-containerBackground, #FFFFFF)';
  } else if (isInRangeHighlight) {
    cellStyle.position = 'relative';
    cellStyle.zIndex = isFillHandleCorner ? 3 : 1;
    cellStyle.backgroundColor = gridPalette.cellRangeBg;
  } else if (isInFillPreview) {
    cellStyle.position = 'relative';
    cellStyle.zIndex = 1;
    cellStyle.backgroundColor = gridPalette.cellFillPreviewBg;
  } else if (isFillHandleCorner) {
    cellStyle.position = 'relative';
    cellStyle.zIndex = 3;
  } else if (isColumnBeingDragged) {
    cellStyle.backgroundColor = gridPalette.cellDragColumnBg;
  }
  if (!isEditing && rangeBoxShadow) {
    cellStyle.boxShadow = rangeBoxShadow;
  }

  return (
    <div
      role="gridcell"
      tabIndex={0}
      data-field={colId}
      data-row-index={rowIndex}
      data-col-index={colIndex}
      data-row-span={isRowSpanAnchor ? rowSpanVal : undefined}
      data-col-span={colSpanCount > 1 ? colSpanCount : undefined}
      data-editable={
        isEditable ? 'true' : isCellEditLocked ? 'false' : undefined
      }
      data-cell-selected={isInRangeHighlight ? 'true' : undefined}
      data-cell-fill-preview={isInFillPreview ? 'true' : undefined}
      data-copy-value={
        isHierarchyCol
          ? treeLeafNode?.label
          : !isUtilityCol && colDef?.type !== 'actions'
            ? formattedValue
            : undefined
      }
      className={[
        'MuiDataGrid-cell',
        isPinned ? 'MuiDataGrid-cell--pinned' : '',
        pinnedSide === 'left'
          ? 'MuiDataGrid-cell--pinnedLeft'
          : pinnedSide === 'right'
            ? 'MuiDataGrid-cell--pinnedRight'
            : '',
        isEditing ? 'MuiDataGrid-cell--editing' : '',
        isEditing && !isRowInEditMode ? 'MuiDataGrid-cell--editing-cell' : '',
        isEditing && isRowInEditMode ? 'MuiDataGrid-cell--editing-row' : '',
        isCellEditLocked ? 'MuiDataGrid-cell--locked' : '',
        isInRangeHighlight ? 'MuiDataGrid-cell--rangeSelected' : '',
        isInFillPreview ? 'MuiDataGrid-cell--fillPreview' : '',
        customCellClassName,
      ]
        .filter(Boolean)
        .join(' ')}
      style={cellStyle}
      onContextMenu={(e) => {
        if (!isSelectableDataCell || !colDef || isEditing) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        const actions = actionsRef.current;
        if (
          effectiveCellSelection &&
          (!actions.cellRange ||
            !isCellInRange(rowIndex, colIndex, actions.cellRange))
        ) {
          actions.setCellRange({
            start: { rowIndex, colIndex },
            end: { rowIndex, colIndex },
          });
        }
        actions.setCellContextMenu({
          mouseX: e.clientX + 2,
          mouseY: e.clientY - 4,
          field: colId,
          headerName: colDef.headerName ?? colId,
          rawValue,
          formattedValue,
          canFilter: !pivotMode && colDef.filterable !== false,
          canGroup:
            !pivotMode && !actions.hasTreeData && colDef.groupable !== false,
          isGrouped: actions.rowGroupingModel.includes(colId),
          canPin: !pivotMode && colDef.pinnable !== false,
          pinnedSide,
        });
      }}
      onMouseDown={(e) => {
        if (
          !effectiveCellSelection ||
          isEditing ||
          e.button !== 0 ||
          !isSelectableDataCell
        ) {
          return;
        }
        const actions = actionsRef.current;
        if (e.shiftKey && actions.cellRange) {
          e.preventDefault();
          actions.setCellRange({
            start: actions.cellRange.start,
            end: { rowIndex, colIndex },
          });
          actions.focusCellAt(rowIndex, colIndex);
        } else {
          actions.isDraggingSelectionRef.current = true;
          actions.setCellRange({
            start: { rowIndex, colIndex },
            end: { rowIndex, colIndex },
          });
        }
      }}
      onMouseEnter={() => {
        if (!effectiveCellSelection || !isSelectableDataCell) {
          return;
        }
        const actions = actionsRef.current;
        if (
          actions.isFillDraggingRef.current &&
          actions.fillSourceRangeRef.current
        ) {
          const src = normalizeCellRange(actions.fillSourceRangeRef.current);
          const verticalDist = Math.max(
            Math.max(0, rowIndex - src.maxRow),
            Math.max(0, src.minRow - rowIndex),
          );
          const horizontalDist = Math.max(
            Math.max(0, colIndex - src.maxCol),
            Math.max(0, src.minCol - colIndex),
          );
          let nextTarget: GridCellRange;
          if (verticalDist === 0 && horizontalDist === 0) {
            nextTarget = actions.fillSourceRangeRef.current;
          } else if (verticalDist >= horizontalDist) {
            nextTarget = {
              start: {
                rowIndex: Math.min(src.minRow, rowIndex),
                colIndex: src.minCol,
              },
              end: {
                rowIndex: Math.max(src.maxRow, rowIndex),
                colIndex: src.maxCol,
              },
            };
          } else {
            nextTarget = {
              start: {
                rowIndex: src.minRow,
                colIndex: Math.min(src.minCol, colIndex),
              },
              end: {
                rowIndex: src.maxRow,
                colIndex: Math.max(src.maxCol, colIndex),
              },
            };
          }
          const prevFill = actions.fillPreviewRangeRef.current;
          if (
            prevFill &&
            prevFill.start.rowIndex === nextTarget.start.rowIndex &&
            prevFill.start.colIndex === nextTarget.start.colIndex &&
            prevFill.end.rowIndex === nextTarget.end.rowIndex &&
            prevFill.end.colIndex === nextTarget.end.colIndex
          ) {
            return;
          }
          actions.fillPreviewRangeRef.current = nextTarget;
          actions.setFillPreviewRange(nextTarget);
          return;
        }
        if (!actions.isDraggingSelectionRef.current) {
          return;
        }
        actions.setCellRange((prev) => {
          if (
            prev &&
            prev.end.rowIndex === rowIndex &&
            prev.end.colIndex === colIndex
          ) {
            return prev;
          }
          return prev
            ? {
                start: prev.start,
                end: { rowIndex, colIndex },
              }
            : {
                start: { rowIndex, colIndex },
                end: { rowIndex, colIndex },
              };
        });
      }}
      onClick={() => {
        if (colDef && !pivotMode) {
          const actions = actionsRef.current;
          const params = {
            id: rowId,
            field: colId,
            value: rawValue,
            row: rowOriginal,
            colDef,
          };
          actions.onCellClick?.(params);
          actions.eventBus.publish('cellClick', params);
        }
      }}
      onDoubleClick={(e) => {
        const actions = actionsRef.current;
        if (colDef && !pivotMode) {
          const params = {
            id: rowId,
            field: colId,
            value: rawValue,
            row: rowOriginal,
            colDef,
          };
          actions.onCellDoubleClick?.(params);
          actions.eventBus.publish('cellDoubleClick', params);
        }
        if (!isEditable) return;
        e.stopPropagation();
        actions.isDraggingSelectionRef.current = false;
        actions.setCellRange(null);
        if (editMode === 'row') {
          actions.startRowEdit(rowOriginal, rowId, colId);
        } else {
          actions.setEditingCell({ rowId, field: colId });
        }
      }}
      onKeyDown={(e) => {
        if (isEditing) return;
        const actions = actionsRef.current;
        const moveOrExtend = (nextRow: number, nextCol: number) => {
          if (effectiveCellSelection && e.shiftKey) {
            actions.setCellRange((prev) => ({
              start: prev?.start ?? {
                rowIndex,
                colIndex,
              },
              end: { rowIndex: nextRow, colIndex: nextCol },
            }));
          } else if (effectiveCellSelection) {
            actions.setCellRange({
              start: { rowIndex: nextRow, colIndex: nextCol },
              end: { rowIndex: nextRow, colIndex: nextCol },
            });
          }
          actions.focusCellAt(nextRow, nextCol);
        };
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          moveOrExtend(rowIndex, Math.min(totalVisibleCols - 1, colIndex + 1));
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          moveOrExtend(rowIndex, Math.max(0, colIndex - 1));
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          moveOrExtend(Math.min(totalRenderedRows - 1, rowIndex + 1), colIndex);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          moveOrExtend(Math.max(0, rowIndex - 1), colIndex);
        } else if (e.key === 'Home') {
          e.preventDefault();
          moveOrExtend(rowIndex, 0);
        } else if (e.key === 'End') {
          e.preventDefault();
          moveOrExtend(rowIndex, totalVisibleCols - 1);
        } else if ((e.key === 'Enter' || e.key === 'F2') && isEditable) {
          e.preventDefault();
          actions.setCellRange(null);
          if (editMode === 'row') {
            actions.startRowEdit(rowOriginal, rowId, colId);
          } else {
            actions.setEditingCell({ rowId, field: colId });
          }
        } else if (
          (e.key === 'Backspace' || e.key === 'Delete') &&
          !(effectiveCellSelection && actions.cellRange) &&
          isEditable &&
          (colDef?.type === undefined ||
            colDef?.type === 'string' ||
            colDef?.type === 'number')
        ) {
          e.preventDefault();
          actions.setCellRange(null);
          if (editMode === 'row') {
            actions.startRowEdit(rowOriginal, rowId, colId, '');
          } else {
            actions.setEditingCell({
              rowId,
              field: colId,
              initialTypedValue: '',
            });
          }
        } else if (
          e.key.length === 1 &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey &&
          e.key !== ' ' &&
          isEditable &&
          (colDef?.type === undefined ||
            colDef?.type === 'string' ||
            colDef?.type === 'number')
        ) {
          e.preventDefault();
          actions.setCellRange(null);
          if (editMode === 'row') {
            actions.startRowEdit(rowOriginal, rowId, colId, e.key);
          } else {
            actions.setEditingCell({
              rowId,
              field: colId,
              initialTypedValue: e.key,
            });
          }
        } else if (e.key === ' ') {
          if (isCheckboxCol && canSelectRow) {
            e.preventDefault();
            row.toggleSelected();
          } else if (isDetailToggleCol) {
            e.preventDefault();
            actions.toggleDetailPanel(rowId);
          }
        }
      }}
    >
      {needsVisibleOverflow ? (
        <div
          className="MuiDataGrid-cellInner"
          style={{ justifyContent: contentJustify }}
        >
          {renderedCellContent}
        </div>
      ) : (
        renderedCellContent
      )}

      {/* Official MUI X Excel-Style Cell Fill Handle */}
      {isFillHandleCorner && (
        <Box
          role="presentation"
          data-testid="cell-fill-handle"
          className="MuiDataGrid-cellFillHandle"
          title="拖拽智能填充数值/序列，双击向下填充至末行"
          onMouseDown={(e) => {
            const actions = actionsRef.current;
            const currentRange = actions.cellRange;
            if (!currentRange) return;
            e.stopPropagation();
            e.preventDefault();
            actions.isFillDraggingRef.current = true;
            actions.fillSourceRangeRef.current = currentRange;
            actions.fillPreviewRangeRef.current = currentRange;
            actions.setFillPreviewRange(currentRange);
          }}
          onDoubleClick={(e) => {
            const actions = actionsRef.current;
            const currentRange = actions.cellRange;
            if (!currentRange) return;
            e.stopPropagation();
            e.preventDefault();
            actions.isFillDraggingRef.current = false;
            actions.setFillPreviewRange(null);
            const src = normalizeCellRange(currentRange);
            const lastDataRowIdx = actions.findLastDataRowIndex(src.maxRow);
            if (lastDataRowIdx > src.maxRow) {
              void actions.commitAutoFill(currentRange, {
                start: {
                  rowIndex: src.minRow,
                  colIndex: src.minCol,
                },
                end: {
                  rowIndex: lastDataRowIdx,
                  colIndex: src.maxCol,
                },
              });
            }
          }}
          sx={{
            position: 'absolute',
            right: -3,
            bottom: -3,
            width: 8,
            height: 8,
            bgcolor: gridPalette.primary,
            border: `1.5px solid ${gridPalette.bg}`,
            boxSizing: 'border-box',
            cursor: 'crosshair',
            zIndex: 6,
            transition: 'transform 100ms ease',
            '&:hover': {
              transform: 'scale(1.25)',
            },
          }}
        />
      )}

      {/* Official MUI X DataGrid Pro continuous pinned-column scroll shadow */}
      {isLeftBoundary && showPinnedShadow && (
        <div
          aria-hidden="true"
          className="MuiDataGrid-scrollShadow MuiDataGrid-scrollShadow--left"
          style={{
            left: hasLeftSectionBorder ? 'calc(100% + 1px)' : '100%',
            opacity: isScrolledLeft ? 1 : 0,
          }}
        />
      )}
      {isRightBoundary && showPinnedShadow && (
        <div
          aria-hidden="true"
          className="MuiDataGrid-scrollShadow MuiDataGrid-scrollShadow--right"
          style={{
            right: hasRightSectionBorder ? 'calc(100% + 1px)' : '100%',
            opacity: isScrolledRight ? 1 : 0,
          }}
        />
      )}
    </div>
  );
}

const GridBodyCell = React.memo(GridBodyCellInner) as typeof GridBodyCellInner;

export interface GridBodyRowProps<R extends GridValidRowModel> {
  row: Row<DataGridFeatures, R>;
  rowOriginal: R;
  rowId: GridRowId;
  rowIndex: number;
  totalRenderedRows: number;
  treeLeafNode?: TreeFlatRow<R>;
  serverTreeNode?: ServerTreeDisplayRow<R>;
  isSelected: boolean;
  canSelectRow: boolean;
  isRowInEditMode: boolean;
  editingCellField: string | null;
  editingCellInitialTypedValue?: string;
  editingRowState: GridEditingRowState | null;
  isExpanded: boolean;
  shouldMountDetailPanel: boolean;
  detailViewportWidth: number;
  isRowDragged: boolean;
  rowDropPos: 'before' | 'after' | null;
  rowCellRange: GridCellRange | null;
  isMultiCellRange: boolean;
  rowFillPreviewRange: GridCellRange | null;
  fillHandleColIndex: number;
  draggedField: string | null;
  columnWindow: VirtualColumnWindow;
  visualLeafColumns: Column<DataGridFeatures, R, unknown>[];
  pinnedLayout: Record<string, PinnedColumnLayout>;
  pinnedColumnsSectionSeparator: GridPinnedColumnsSectionSeparator;
  showCellVerticalBorder: boolean;
  isScrolledLeft: boolean;
  isScrolledRight: boolean;
  densityMetrics: DensityMetrics;
  gridPalette: DataGridPaletteTokens;
  rowSpanMatrix: ReadonlyMap<string, number> | null;
  hasAnyColSpan: boolean;
  visibleColDefsForMatrix: Array<GridColDef<R> | undefined>;
  firstDataColId?: string;
  editMode: GridEditMode;
  effectiveCheckboxSelection: boolean;
  disableRowSelectionOnClick: boolean;
  disableMultipleRowSelection: boolean;
  effectiveRowReordering: boolean;
  isSortedOrFiltered: boolean;
  effectiveCellSelection: boolean;
  pivotMode: boolean;
  hasRowGrouping: boolean;
  rowGroupingColumnMode: GridRowGroupingColumnMode;
  hasProcessRowUpdate: boolean;
  keepDetailContentMounted: boolean;
  hasRowClickHandler: boolean;
  moreActionsLabel: string;
  getRowHeight?: DataGridProProps<R>['getRowHeight'];
  getRowSpacing?: DataGridProProps<R>['getRowSpacing'];
  getRowClassName?: DataGridProProps<R>['getRowClassName'];
  getCellClassName?: DataGridProProps<R>['getCellClassName'];
  effectiveDetailPanelContent?: DataGridProProps<R>['getDetailPanelContent'];
  getDetailPanelHeight?: DataGridProProps<R>['getDetailPanelHeight'];
  canEditRowCell: (
    row: R,
    colDef: GridColDef<R>,
    rowIdOverride?: GridRowId,
  ) => boolean;
  formatCellValue: (val: unknown, row: R, colDef: GridColDef<R>) => string;
  actionsRef: { readonly current: GridBodyRowActions<R> };
}

function GridBodyRowInner<R extends GridValidRowModel>(
  props: GridBodyRowProps<R>,
) {
  const {
    row,
    rowOriginal,
    rowId,
    rowIndex,
    totalRenderedRows,
    treeLeafNode,
    serverTreeNode,
    isSelected,
    canSelectRow,
    isRowInEditMode,
    editingCellField,
    editingCellInitialTypedValue,
    editingRowState,
    isExpanded,
    shouldMountDetailPanel,
    detailViewportWidth,
    isRowDragged,
    rowDropPos,
    rowCellRange,
    isMultiCellRange,
    rowFillPreviewRange,
    fillHandleColIndex,
    draggedField,
    columnWindow,
    pinnedLayout,
    pinnedColumnsSectionSeparator,
    showCellVerticalBorder,
    isScrolledLeft,
    isScrolledRight,
    densityMetrics,
    gridPalette,
    rowSpanMatrix,
    hasAnyColSpan,
    visibleColDefsForMatrix,
    firstDataColId,
    editMode,
    effectiveCheckboxSelection,
    disableRowSelectionOnClick,
    disableMultipleRowSelection,
    effectiveRowReordering,
    isSortedOrFiltered,
    effectiveCellSelection,
    pivotMode,
    hasRowGrouping,
    rowGroupingColumnMode,
    hasProcessRowUpdate,
    keepDetailContentMounted,
    hasRowClickHandler,
    moreActionsLabel,
    getRowHeight,
    getRowSpacing,
    getRowClassName,
    getCellClassName,
    effectiveDetailPanelContent,
    getDetailPanelHeight,
    canEditRowCell,
    formatCellValue,
    actionsRef,
  } = props;

  const rowHeightCfg = resolveRowHeightConfig(
    rowOriginal,
    rowId,
    densityMetrics.rowHeight,
    pivotMode ? undefined : getRowHeight,
  );
  const customRowClassName = getRowClassName
    ? getRowClassName({ id: rowId, row: rowOriginal })
    : '';

  const rowBg = isRowInEditMode
    ? 'var(--DataGrid-editingRowBg, #F5F9FF)'
    : isRowDragged
      ? 'var(--DataGrid-rowSelectedBackground, #EDF4FC)'
      : isSelected
        ? 'var(--DataGrid-rowSelectedBackground, #EDF4FC)'
        : 'var(--DataGrid-containerBackground, #FFFFFF)';
  const rowHoverBg = isRowInEditMode
    ? 'var(--DataGrid-editingRowBg, #F5F9FF)'
    : isSelected
      ? 'var(--DataGrid-rowSelectedHoverBackground, #E3EFFB)'
      : 'var(--DataGrid-rowHoverBackground, #F5F5F5)';

  const visibleCells = row.getVisibleCells();
  const colSpanLayouts = hasAnyColSpan
    ? computeColSpanRow(
        rowOriginal,
        visibleColDefsForMatrix,
        visibleCells.map((c) => c.column.getSize()),
      )
    : null;
  const detailHeight =
    isExpanded && getDetailPanelHeight
      ? getDetailPanelHeight({ id: rowId, row: rowOriginal })
      : 'auto';
  const rowSpacing = getRowSpacing
    ? getRowSpacing({
        id: rowId,
        model: rowOriginal,
        isFirstVisible: rowIndex === 0,
        isLastVisible: rowIndex === totalRenderedRows - 1,
        indexRelativeToCurrentPage: rowIndex,
      })
    : undefined;

  const renderCellElement = (
    cell: Cell<DataGridFeatures, R, unknown>,
    colIndex: number,
  ) => {
    const colSpanInfo = colSpanLayouts?.[colIndex];
    if (colSpanInfo?.covered) {
      return null;
    }

    const colId = cell.column.id;
    const rowSpanVal = rowSpanMatrix
      ? (rowSpanMatrix.get(`${rowIndex}:${colId}`) ?? 1)
      : 1;
    const cellRenderWidth =
      colSpanInfo && colSpanInfo.spanCount > 1
        ? colSpanInfo.totalWidth
        : cell.column.getSize();
    const meta = cell.column.columnDef.meta as ColumnMetaExt<R> | undefined;
    const colDef = meta?.colDef;
    const isCheckboxCol = colId === GRID_CHECKBOX_SELECTION_FIELD;
    const isReorderCol = colId === GRID_REORDER_COL_FIELD;
    const isDetailToggleCol = colId === GRID_DETAIL_PANEL_TOGGLE_FIELD;
    const isHierarchyCol = isHierarchyColId(colId);
    const isUtilityCol = isCheckboxCol || isReorderCol || isDetailToggleCol;
    const isSelectableDataCell =
      !isUtilityCol && !isHierarchyCol && colDef?.type !== 'actions';
    const isColumnEditable =
      Boolean(colDef?.editable) &&
      !isUtilityCol &&
      !isHierarchyCol &&
      colDef?.type !== 'actions';
    const isEditable =
      isColumnEditable &&
      Boolean(colDef && canEditRowCell(rowOriginal, colDef, rowId));
    const isCellEditLocked = isColumnEditable && !isEditable;
    const isEditing =
      (editMode === 'cell' && editingCellField === colId) ||
      (isRowInEditMode && isEditable);

    const rangeEdges =
      rowCellRange &&
      effectiveCellSelection &&
      isSelectableDataCell &&
      !isEditing
        ? getCellRangeEdges(rowIndex, colIndex, rowCellRange)
        : null;
    const isInRangeHighlight = Boolean(rangeEdges) && isMultiCellRange;
    const isSingleSelectedCell = Boolean(rangeEdges) && !isMultiCellRange;

    const fillPreviewEdges =
      rowFillPreviewRange &&
      effectiveCellSelection &&
      isSelectableDataCell
        ? getCellRangeEdges(rowIndex, colIndex, rowFillPreviewRange)
        : null;
    const isInFillPreview = Boolean(
      fillPreviewEdges &&
        (!rowCellRange || !isCellInRange(rowIndex, colIndex, rowCellRange)),
    );
    const isFillHandleCorner = Boolean(
      fillHandleColIndex === colIndex &&
        effectiveCellSelection &&
        hasProcessRowUpdate &&
        !isEditing &&
        isSelectableDataCell,
    );

    const pinnedInfo = pinnedLayout[colId];
    const pinnedSide = pinnedInfo?.side ?? false;
    const pinnedOffset = pinnedInfo?.offset ?? 0;
    const isLeftBoundary = pinnedSide === 'left' && Boolean(pinnedInfo?.isBoundary);
    const isRightBoundary =
      pinnedSide === 'right' && Boolean(pinnedInfo?.isBoundary);

    const rawValue = cell.getValue();
    const formattedValue = colDef
      ? formatCellValue(rawValue, rowOriginal, colDef)
      : String(rawValue ?? '');

    const customCellClassName =
      getCellClassName && colDef
        ? getCellClassName({
            id: rowId,
            field: colId,
            value: rawValue,
            row: rowOriginal,
            colDef,
          })
        : '';

    const editValue = isEditing
      ? isRowInEditMode
        ? (editingRowState?.drafts[colId] ?? rawValue)
        : rawValue
      : undefined;
    const initialTypedValue = isEditing
      ? isRowInEditMode
        ? editingRowState?.focusField === colId
          ? editingRowState.initialTypedValue
          : undefined
        : editingCellInitialTypedValue
      : undefined;
    const autoFocusEdit = isEditing
      ? isRowInEditMode
        ? editingRowState?.focusField === colId
        : true
      : false;

    const isFirstDataCol = colId === firstDataColId;
    const scopedServerTreeNode =
      serverTreeNode &&
      (isFirstDataCol ||
        colId === GRID_DETAIL_PANEL_TOGGLE_FIELD ||
        colDef?.type === 'actions')
        ? serverTreeNode
        : undefined;

    return (
      <GridBodyCell
        key={cell.id}
        cell={cell}
        row={row}
        rowOriginal={rowOriginal}
        rowId={rowId}
        rowIndex={rowIndex}
        colIndex={colIndex}
        colId={colId}
        colDef={colDef}
        totalVisibleCols={visibleCells.length}
        totalRenderedRows={totalRenderedRows}
        colSpanCount={colSpanInfo?.spanCount ?? 1}
        cellRenderWidth={cellRenderWidth}
        rowSpanVal={rowSpanVal}
        isSelected={isSelected}
        canSelectRow={canSelectRow}
        isExpanded={isExpanded}
        isRowInEditMode={isRowInEditMode}
        isEditing={isEditing}
        editValue={editValue}
        initialTypedValue={initialTypedValue}
        autoFocusEdit={autoFocusEdit}
        isEditable={isEditable}
        isCellEditLocked={isCellEditLocked}
        isColumnBeingDragged={draggedField === colId}
        isInRangeHighlight={isInRangeHighlight}
        isSingleSelectedCell={isSingleSelectedCell}
        rangeEdgeTop={Boolean(rangeEdges?.top)}
        rangeEdgeRight={Boolean(rangeEdges?.right)}
        rangeEdgeBottom={Boolean(rangeEdges?.bottom)}
        rangeEdgeLeft={Boolean(rangeEdges?.left)}
        isInFillPreview={isInFillPreview}
        fillEdgeTop={Boolean(fillPreviewEdges?.top)}
        fillEdgeRight={Boolean(fillPreviewEdges?.right)}
        fillEdgeBottom={Boolean(fillPreviewEdges?.bottom)}
        fillEdgeLeft={Boolean(fillPreviewEdges?.left)}
        isFillHandleCorner={isFillHandleCorner}
        pinnedSide={pinnedSide}
        pinnedOffset={pinnedOffset}
        isLeftBoundary={isLeftBoundary}
        isRightBoundary={isRightBoundary}
        isScrolledLeft={isLeftBoundary ? isScrolledLeft : false}
        isScrolledRight={isRightBoundary ? isScrolledRight : false}
        pinnedColumnsSectionSeparator={pinnedColumnsSectionSeparator}
        showCellVerticalBorder={showCellVerticalBorder}
        rowBg={rowBg}
        rowHeightIsAuto={rowHeightCfg.isAuto}
        densityRowHeight={densityMetrics.rowHeight}
        densityCellPaddingX={densityMetrics.cellPaddingX}
        densityFontSize={densityMetrics.fontSize}
        gridPalette={gridPalette}
        treeLeafNode={isHierarchyCol ? treeLeafNode : undefined}
        serverTreeNode={scopedServerTreeNode}
        isFirstDataCol={isFirstDataCol}
        hasRowGrouping={hasRowGrouping}
        rowGroupingColumnMode={rowGroupingColumnMode}
        isSortedOrFiltered={isSortedOrFiltered}
        disableMultipleRowSelection={disableMultipleRowSelection}
        effectiveCellSelection={effectiveCellSelection}
        pivotMode={pivotMode}
        editMode={editMode}
        rawValue={rawValue}
        formattedValue={formattedValue}
        customCellClassName={customCellClassName}
        moreActionsLabel={moreActionsLabel}
        actionsRef={actionsRef}
      />
    );
  };

  return (
    <React.Fragment>
      <div
        role="row"
        className={[
          'MuiDataGrid-row',
          isSelected ? 'Mui-selected' : '',
          isRowInEditMode ? 'MuiDataGrid-row--editing' : '',
          isRowDragged ? 'MuiDataGrid-row--dragging' : '',
          rowHeightCfg.isAuto ? 'MuiDataGrid-row--dynamicHeight' : '',
          customRowClassName,
        ]
          .filter(Boolean)
          .join(' ')}
        aria-selected={effectiveCheckboxSelection ? isSelected : undefined}
        data-row-id={rowId}
        data-rowindex={rowIndex}
        data-row-height={
          rowHeightCfg.isAuto ? 'auto' : String(rowHeightCfg.height)
        }
        data-row-selectable={canSelectRow ? 'true' : 'false'}
        data-row-editing={isRowInEditMode ? 'true' : undefined}
        onDragOver={(e) => {
          const act = actionsRef.current;
          if (
            !effectiveRowReordering ||
            (act.draggedRowIdRef.current === null && act.draggedRowId === null) ||
            isSortedOrFiltered
          ) {
            return;
          }
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          const rect = e.currentTarget.getBoundingClientRect();
          const pos: 'before' | 'after' =
            e.clientY >= rect.top + rect.height / 2 ? 'after' : 'before';
          act.setRowDropTarget((prev) =>
            prev?.rowId === rowId && prev.position === pos
              ? prev
              : { rowId, position: pos },
          );
        }}
        onDrop={(e) => {
          const act = actionsRef.current;
          if (
            !effectiveRowReordering ||
            (act.draggedRowIdRef.current === null && act.draggedRowId === null) ||
            isSortedOrFiltered
          ) {
            return;
          }
          e.preventDefault();
          const rect = e.currentTarget.getBoundingClientRect();
          const pos: 'before' | 'after' =
            e.clientY >= rect.top + rect.height / 2 ? 'after' : 'before';
          act.handleRowReorderDrop(
            rowId,
            pos,
            e.dataTransfer.getData('text/plain'),
          );
        }}
        onClick={() => {
          const act = actionsRef.current;
          // Official MUI X editMode="row": clicking another row commits the active editing row
          if (
            editMode === 'row' &&
            act.editingRow &&
            act.editingRow.rowId !== rowId
          ) {
            const activeEditingRowId = act.editingRow.rowId;
            const prevEditingRowObj = act.displayRows.find(
              (r) => String(r.id) === String(activeEditingRowId),
            );
            if (prevEditingRowObj) {
              void act.commitRowEdit(
                prevEditingRowObj.original,
                undefined,
                undefined,
                undefined,
                'stay',
                activeEditingRowId,
              );
            } else {
              act.setEditingRow(null);
            }
          }
          if (
            effectiveCheckboxSelection &&
            !disableRowSelectionOnClick &&
            canSelectRow
          ) {
            row.toggleSelected();
          }
          if (!pivotMode) {
            act.onRowClick?.(rowOriginal, rowId);
          }
        }}
        onDoubleClick={() => {
          if (!pivotMode) {
            const act = actionsRef.current;
            const params = { id: rowId, row: rowOriginal };
            act.onRowDoubleClick?.(params);
            act.eventBus.publish('rowDoubleClick', params);
          }
        }}
        style={
          {
            alignItems: rowHeightCfg.isAuto ? 'stretch' : undefined,
            height: rowHeightCfg.isAuto ? 'auto' : rowHeightCfg.height,
            minHeight: rowHeightCfg.minHeight,
            marginTop: rowSpacing?.top ? rowSpacing.top : undefined,
            marginBottom: rowSpacing?.bottom ? rowSpacing.bottom : undefined,
            backgroundColor: rowBg,
            boxShadow:
              rowDropPos === 'before'
                ? `inset 0 2px 0 0 ${gridPalette.primary}`
                : rowDropPos === 'after'
                  ? `inset 0 -2px 0 0 ${gridPalette.primary}`
                  : isRowInEditMode
                    ? `inset 0 1px 0 0 ${alpha(gridPalette.primary, gridPalette.isDark ? 0.5 : 0.35)}, inset 0 -1px 0 0 ${alpha(gridPalette.primary, gridPalette.isDark ? 0.5 : 0.35)}`
                    : 'none',
            cursor:
              (effectiveCheckboxSelection && !disableRowSelectionOnClick) ||
              (!pivotMode && hasRowClickHandler)
                ? 'pointer'
                : 'default',
            '--row-hover-bg': rowHoverBg,
          } as React.CSSProperties
        }
      >
        {columnWindow.isVirtualized ? (
          <>
            {columnWindow.leftIndices.map((idx) =>
              visibleCells[idx] ? renderCellElement(visibleCells[idx], idx) : null,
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
              visibleCells[idx] ? renderCellElement(visibleCells[idx], idx) : null,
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
              visibleCells[idx] ? renderCellElement(visibleCells[idx], idx) : null,
            )}
          </>
        ) : (
          visibleCells.map((cell, colIndex) => renderCellElement(cell, colIndex))
        )}
      </div>

      {/* Official MUI X DataGrid Pro Master-Detail Expanded Panel (lazy-mounted on first expand) */}
      {effectiveDetailPanelContent && shouldMountDetailPanel && (
        <Collapse
          in={isExpanded}
          timeout={180}
          unmountOnExit={!keepDetailContentMounted}
        >
          <Box
            role="row"
            className="MuiDataGrid-detailPanel"
            data-detail-row-id={rowId}
            sx={{
              width: '100%',
              bgcolor: gridPalette.surfaceSubtle,
              borderBottom: '1px solid var(--DataGrid-rowBorderColor, #E0E0E0)',
              boxSizing: 'border-box',
            }}
          >
            <Box
              role="gridcell"
              sx={{
                position: 'sticky',
                left: 0,
                width:
                  detailViewportWidth > 0 ? `${detailViewportWidth}px` : '100%',
                height: detailHeight,
                overflowY:
                  typeof detailHeight === 'number' ? 'auto' : undefined,
                boxSizing: 'border-box',
              }}
            >
              {effectiveDetailPanelContent({
                id: rowId,
                row: rowOriginal,
              })}
            </Box>
          </Box>
        </Collapse>
      )}
    </React.Fragment>
  );
}

export const GridBodyRow = React.memo(
  GridBodyRowInner,
) as typeof GridBodyRowInner;
