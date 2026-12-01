import type { SortingState } from '@tanstack/react-table';
import type {
  GridDataSource,
  GridFilterItem,
  GridFilterModel,
  GridPaginationModel,
  GridPinnedColumnFields,
  GridPivotModel,
  GridSortModel,
  GridStateSnapshot,
  GridValidRowModel,
} from '../types';

export function areShallowArraysEqual<T>(
  a: readonly T[] | undefined,
  b: readonly T[] | undefined,
): boolean {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (!Object.is(a[i], b[i])) return false;
  }
  return true;
}

export function areShallowRecordsEqual<T extends Record<string, unknown>>(
  a: T | undefined,
  b: T | undefined,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  for (let i = 0; i < aKeys.length; i += 1) {
    const k = aKeys[i];
    if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
    if (!Object.is(a[k], b[k])) return false;
  }
  return true;
}

export function areSortModelsEqual(
  a: GridSortModel | undefined,
  b: GridSortModel | undefined,
): boolean {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i].field !== b[i].field || a[i].sort !== b[i].sort) return false;
  }
  return true;
}

export function areTanStackSortingsEqual(
  a: SortingState | undefined,
  b: SortingState | undefined,
): boolean {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i].id !== b[i].id || Boolean(a[i].desc) !== Boolean(b[i].desc)) {
      return false;
    }
  }
  return true;
}

function areFilterItemValuesEqual(
  a: GridFilterItem['value'],
  b: GridFilterItem['value'],
): boolean {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return areShallowArraysEqual(a, b);
  }
  return false;
}

export function areFilterModelsEqual(
  a: GridFilterModel | undefined,
  b: GridFilterModel | undefined,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  if ((a.logicOperator ?? 'and') !== (b.logicOperator ?? 'and')) return false;
  const aQuick = a.quickFilterValues ?? [];
  const bQuick = b.quickFilterValues ?? [];
  if (!areShallowArraysEqual(aQuick, bQuick)) return false;
  if (a.items.length !== b.items.length) return false;
  for (let i = 0; i < a.items.length; i += 1) {
    const ai = a.items[i];
    const bi = b.items[i];
    if (
      ai.id !== bi.id ||
      ai.field !== bi.field ||
      ai.operator !== bi.operator ||
      !areFilterItemValuesEqual(ai.value, bi.value)
    ) {
      return false;
    }
  }
  return true;
}

export function arePaginationModelsEqual(
  a: GridPaginationModel | undefined,
  b: GridPaginationModel | undefined,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.page === b.page && a.pageSize === b.pageSize;
}

export function arePinnedColumnsEqual(
  a: GridPinnedColumnFields | undefined,
  b: GridPinnedColumnFields | undefined,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    areShallowArraysEqual(a.left ?? [], b.left ?? []) &&
    areShallowArraysEqual(a.right ?? [], b.right ?? [])
  );
}

export function arePivotModelsEqual(
  a: GridPivotModel | undefined,
  b: GridPivotModel | undefined,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  if (!areShallowArraysEqual(a.rows, b.rows)) return false;
  if (!areShallowArraysEqual(a.columns, b.columns)) return false;
  if (a.values.length !== b.values.length) return false;
  for (let i = 0; i < a.values.length; i += 1) {
    if (
      a.values[i].field !== b.values[i].field ||
      a.values[i].aggFunc !== b.values[i].aggFunc
    ) {
      return false;
    }
  }
  return true;
}

export function areGridStateSnapshotsEqual(
  a: GridStateSnapshot,
  b: GridStateSnapshot,
): boolean {
  if (a === b) return true;
  return (
    a.density === b.density &&
    a.filteredRowCount === b.filteredRowCount &&
    a.totalRowCount === b.totalRowCount &&
    Boolean(a.pivotMode) === Boolean(b.pivotMode) &&
    arePaginationModelsEqual(a.paginationModel, b.paginationModel) &&
    areSortModelsEqual(a.sorting, b.sorting) &&
    areFilterModelsEqual(a.filterModel, b.filterModel) &&
    areShallowRecordsEqual(a.columnVisibilityModel, b.columnVisibilityModel) &&
    areShallowArraysEqual(a.columnOrder, b.columnOrder) &&
    arePinnedColumnsEqual(a.pinnedColumns, b.pinnedColumns) &&
    areShallowRecordsEqual(a.columnSizing, b.columnSizing) &&
    areShallowArraysEqual(a.rowSelectionModel, b.rowSelectionModel) &&
    areShallowArraysEqual(
      a.detailPanelExpandedRowIds,
      b.detailPanelExpandedRowIds,
    ) &&
    areShallowArraysEqual(a.rowGroupingModel, b.rowGroupingModel) &&
    areShallowRecordsEqual(a.aggregationModel, b.aggregationModel) &&
    arePivotModelsEqual(a.pivotModel, b.pivotModel)
  );
}

export function areDataSourcesEqual<R extends GridValidRowModel>(
  a: GridDataSource<R> | undefined,
  b: GridDataSource<R> | undefined,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.getRows === b.getRows &&
    a.getGroupKey === b.getGroupKey &&
    a.getChildrenCount === b.getChildrenCount &&
    a.updateRow === b.updateRow
  );
}
