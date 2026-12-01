import test from 'node:test';
import assert from 'node:assert/strict';
import type { GridDataSource, GridStateSnapshot } from '../types';
import {
  areDataSourcesEqual,
  areFilterModelsEqual,
  areGridStateSnapshotsEqual,
  arePaginationModelsEqual,
  arePinnedColumnsEqual,
  arePivotModelsEqual,
  areShallowArraysEqual,
  areShallowRecordsEqual,
  areSortModelsEqual,
  areTanStackSortingsEqual,
} from './stateEquality';

test('structural comparators match cloned models and reject real changes without JSON.stringify', () => {
  assert.equal(areShallowArraysEqual([1, 2, 3], [1, 2, 3]), true);
  assert.equal(areShallowArraysEqual([1, 2], [1, 2, 3]), false);
  assert.equal(areShallowRecordsEqual({ a: true, b: false }, { a: true, b: false }), true);
  assert.equal(areShallowRecordsEqual({ a: true }, { a: false }), false);

  assert.equal(
    areSortModelsEqual(
      [{ field: 'amount', sort: 'desc' }],
      [{ field: 'amount', sort: 'desc' }],
    ),
    true,
  );
  assert.equal(
    areSortModelsEqual(
      [{ field: 'amount', sort: 'desc' }],
      [{ field: 'amount', sort: 'asc' }],
    ),
    false,
  );
  assert.equal(
    areTanStackSortingsEqual(
      [{ id: 'amount', desc: true }],
      [{ id: 'amount', desc: true }],
    ),
    true,
  );

  assert.equal(
    areFilterModelsEqual(
      {
        items: [{ id: 'f1', field: 'region', operator: 'isAnyOf', value: ['华东', '华南'] }],
        quickFilterValues: ['vip'],
      },
      {
        items: [{ id: 'f1', field: 'region', operator: 'isAnyOf', value: ['华东', '华南'] }],
        logicOperator: 'and',
        quickFilterValues: ['vip'],
      },
    ),
    true,
  );
  assert.equal(
    areFilterModelsEqual(
      {
        items: [{ id: 'f1', field: 'region', operator: 'isAnyOf', value: ['华东', '华南'] }],
      },
      {
        items: [{ id: 'f1', field: 'region', operator: 'isAnyOf', value: ['华东', '华北'] }],
      },
    ),
    false,
  );

  assert.equal(
    arePaginationModelsEqual({ page: 1, pageSize: 25 }, { page: 1, pageSize: 25 }),
    true,
  );
  assert.equal(
    arePinnedColumnsEqual({ left: ['id'], right: ['actions'] }, { left: ['id'], right: ['actions'] }),
    true,
  );
  assert.equal(
    arePivotModelsEqual(
      { rows: ['region'], columns: ['status'], values: [{ field: 'amount', aggFunc: 'sum' }] },
      { rows: ['region'], columns: ['status'], values: [{ field: 'amount', aggFunc: 'sum' }] },
    ),
    true,
  );
});

test('areDataSourcesEqual stabilizes recreated wrapper objects with identical callbacks', () => {
  const getRows: GridDataSource['getRows'] = async () => ({ rows: [], rowCount: 0 });
  const updateRow: NonNullable<GridDataSource['updateRow']> = async ({ newRow }) => newRow;

  assert.equal(
    areDataSourcesEqual({ getRows, updateRow }, { getRows, updateRow }),
    true,
  );
  assert.equal(
    areDataSourcesEqual(
      { getRows },
      { getRows: async () => ({ rows: [], rowCount: 0 }) },
    ),
    false,
  );
});

test('areGridStateSnapshotsEqual compares full snapshots structurally', () => {
  const makeSnapshot = (density: GridStateSnapshot['density'] = 'standard'): GridStateSnapshot => ({
    sorting: [{ field: 'amount', sort: 'desc' }],
    filterModel: {
      items: [{ id: '1', field: 'region', operator: 'is', value: '华东' }],
      logicOperator: 'and',
      quickFilterValues: [],
    },
    columnVisibilityModel: { notes: false },
    columnOrder: ['id', 'amount'],
    pinnedColumns: { left: ['id'], right: [] },
    columnSizing: { amount: 180 },
    paginationModel: { page: 0, pageSize: 10 },
    rowSelectionModel: ['O-1', 'O-2'],
    detailPanelExpandedRowIds: ['O-1'],
    rowGroupingModel: ['region'],
    aggregationModel: { amount: 'sum' },
    pivotMode: false,
    pivotModel: undefined,
    density,
    filteredRowCount: 50,
    totalRowCount: 100,
  });

  assert.equal(areGridStateSnapshotsEqual(makeSnapshot(), makeSnapshot()), true);
  assert.equal(
    areGridStateSnapshotsEqual(makeSnapshot('standard'), makeSnapshot('compact')),
    false,
  );
});
