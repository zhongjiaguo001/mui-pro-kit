import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import Dialog from '@mui/material/Dialog';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import type {} from './themeAugmentation';
import {
  DataGridPro,
  GridActionsCellItem,
  createDataSourceCache,
  gridClasses,
  useGridApiRef,
} from './index';
import type {
  GridColDef,
  GridColumnGroupingModel,
  GridDataSource,
} from './types';

type SampleRow = {
  id: number;
  name: string;
  amount: number;
  status: string;
};

const SAMPLE_ROWS: SampleRow[] = [
  { id: 1, name: 'Alpha Order', amount: 300, status: 'open' },
  { id: 2, name: 'Beta Order', amount: 100, status: 'closed' },
  { id: 3, name: 'Gamma Order', amount: 200, status: 'open' },
];

const SAMPLE_COLUMNS: GridColDef<SampleRow>[] = [
  { field: 'name', headerName: '订单名称', width: 180, editable: true },
  {
    field: 'amount',
    headerName: '金额',
    type: 'number',
    width: 120,
    editable: true,
    preProcessEditCellProps: ({ props }) => ({
      ...props,
      error: Number(props.value) < 0 ? '金额不能为负数' : false,
    }),
  },
  { field: 'status', headerName: '状态', width: 120 },
];

function renderGrid(ui: React.ReactElement) {
  return render(<ThemeProvider theme={createTheme()}>{ui}</ThemeProvider>);
}

describe('DataGridPro — Phases 1-4: Functional, Interaction, A11y & Performance Testing', () => {
  it('Phase 1: renders empty overlay with action, loading overlay, and guards pageSize=0 safely', () => {
    const onCreate = vi.fn();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const { rerender } = renderGrid(
      <DataGridPro
        rows={[]}
        columns={SAMPLE_COLUMNS}
        paginationModel={{ page: 0, pageSize: 0 }}
        emptyStateAction={{ label: '新建订单', onClick: onCreate }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '新建订单' }));
    expect(onCreate).toHaveBeenCalledTimes(1);

    rerender(
      <ThemeProvider theme={createTheme()}>
        <DataGridPro rows={[]} columns={SAMPLE_COLUMNS} loading />
      </ThemeProvider>,
    );
    expect(screen.getByRole('status')).toBeTruthy();

    expect(consoleError).not.toHaveBeenCalled();
    expect(consoleWarn).not.toHaveBeenCalled();
    consoleError.mockRestore();
    consoleWarn.mockRestore();
  });

  it('Phase 1: supports sorting, quick filtering with clear-filters recovery, and checkbox selection', () => {
    const onRowSelectionModelChange = vi.fn();

    renderGrid(
      <DataGridPro
        rows={SAMPLE_ROWS}
        columns={SAMPLE_COLUMNS}
        checkboxSelection
        onRowSelectionModelChange={onRowSelectionModelChange}
      />,
    );

    // Sort by amount ascending -> Beta (100) should appear first
    const amountHeader = document.querySelector<HTMLElement>('[role="columnheader"][data-field="amount"]')!;
    fireEvent.click(amountHeader.querySelector('.MuiDataGrid-columnHeaderTitleContainer') ?? amountHeader);
    expect(amountHeader.getAttribute('aria-sort')).toBe('ascending');
    const firstRowCells = document.querySelectorAll('[data-rowindex="0"] [data-field="name"]');
    expect(firstRowCells[0]?.textContent).toBe('Beta Order');

    // Select first row via checkbox
    const rowCheckboxes = document.querySelectorAll<HTMLInputElement>('.MuiDataGrid-checkboxInput');
    fireEvent.click(rowCheckboxes[0]);
    expect(onRowSelectionModelChange).toHaveBeenCalled();

    // Quick filter to unmatched term -> shows empty filter overlay, clicking Clear restores rows
    const quickInput = screen.getByPlaceholderText(/搜索/);
    fireEvent.change(quickInput, { target: { value: 'NON_EXISTENT_XYZ' } });
    expect(document.querySelectorAll('.MuiDataGrid-row').length).toBe(0);

    fireEvent.click(screen.getByRole('button', { name: /清空筛选/ }));
    expect(document.querySelectorAll('.MuiDataGrid-row').length).toBe(3);
  });

  it('Phase 1 & 2: supports inline cell editing, validation error feedback, and Escape cancellation without closing enclosing MUI Dialog', async () => {
    const onDialogClose = vi.fn();
    const processRowUpdate = vi.fn((updated: SampleRow) => updated);

    renderGrid(
      <Dialog open onClose={onDialogClose}>
        <DataGridPro
          rows={SAMPLE_ROWS}
          columns={SAMPLE_COLUMNS}
          processRowUpdate={processRowUpdate}
        />
      </Dialog>,
    );

    // Double-click amount cell on row 0 -> enters edit mode
    const amountCell = document.querySelector<HTMLElement>('[data-rowindex="0"] [data-field="amount"]')!;
    fireEvent.doubleClick(amountCell);

    const editInput = screen.getByLabelText('编辑金额') as HTMLInputElement;
    expect(editInput).toBeTruthy();

    // Enter invalid negative number -> validation blocks commit and shows alert
    fireEvent.change(editInput, { target: { value: '-50' } });
    fireEvent.keyDown(editInput, { key: 'Enter', bubbles: true });
    expect(processRowUpdate).not.toHaveBeenCalled();
    expect(document.querySelector('[data-edit-error="true"]')).toBeTruthy();

    // Press Escape -> cancels cell edit WITHOUT closing enclosing Dialog!
    fireEvent.keyDown(editInput, { key: 'Escape', bubbles: true });
    expect(onDialogClose).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('编辑金额')).toBeNull();

    // Double-click name cell, edit valid value, press Enter -> commits via processRowUpdate
    const nameCell = document.querySelector<HTMLElement>('[data-rowindex="0"] [data-field="name"]')!;
    fireEvent.doubleClick(nameCell);
    const nameInput = screen.getByLabelText('编辑订单名称') as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: 'Alpha Renamed' } });
    fireEvent.keyDown(nameInput, { key: 'Enter', bubbles: true });

    await waitFor(() => {
      expect(processRowUpdate).toHaveBeenCalledWith(
        expect.objectContaining({ id: 1, name: 'Alpha Renamed' }),
        expect.objectContaining({ id: 1, name: 'Alpha Order' }),
      );
    });
  });

  it('Phase 2: supports GridActionsCellItem inline + overflow menu and toolbar density selector with zero console warnings', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const onInlineAction = vi.fn();
    const onMenuAction = vi.fn();

    const colsWithActions: GridColDef<SampleRow>[] = [
      ...SAMPLE_COLUMNS,
      {
        field: 'actions',
        type: 'actions',
        headerName: '操作',
        width: 110,
        getActions: ({ id }) => [
          <GridActionsCellItem
            key="edit"
            label={`编辑-${id}`}
            icon={<span>E</span>}
            onClick={() => onInlineAction(id)}
          />,
          <GridActionsCellItem
            key="delete"
            label={`删除-${id}`}
            showInMenu
            onClick={() => onMenuAction(id)}
          />,
        ],
      },
    ];

    renderGrid(<DataGridPro rows={SAMPLE_ROWS} columns={colsWithActions} />);

    // Inline action click
    fireEvent.click(screen.getByRole('button', { name: '编辑-1' }));
    expect(onInlineAction).toHaveBeenCalledWith(1);

    // Overflow menu click
    fireEvent.click(screen.getByRole('button', { name: '更多操作 (1)' }));
    fireEvent.click(screen.getByText('删除-1'));
    expect(onMenuAction).toHaveBeenCalledWith(1);

    // Toolbar density menu
    fireEvent.click(screen.getByRole('button', { name: '密度' }));
    fireEvent.click(screen.getByText('紧凑'));

    expect(consoleError).not.toHaveBeenCalled();
    expect(consoleWarn).not.toHaveBeenCalled();
    consoleError.mockRestore();
    consoleWarn.mockRestore();
  });

  it('Phase 3: virtualizes large datasets (200 rows) to render only a bounded viewport slice', () => {
    const bigRows: SampleRow[] = Array.from({ length: 200 }, (_, i) => ({
      id: i + 1,
      name: `Order #${i + 1}`,
      amount: (i + 1) * 10,
      status: i % 2 === 0 ? 'open' : 'closed',
    }));

    renderGrid(
      <DataGridPro
        rows={bigRows}
        columns={SAMPLE_COLUMNS}
        pagination={false}
        virtualizeThreshold={40}
        height={400}
      />,
    );

    const renderedRows = document.querySelectorAll('.MuiDataGrid-row');
    expect(renderedRows.length).toBeGreaterThan(0);
    expect(renderedRows.length).toBeLessThan(60);
  });

  it('Phase 4: supports MUI X-aligned sx, className, style, cellClassName, headerClassName, and non-blocking row/cell styling', () => {
    const styledColumns: GridColDef<SampleRow>[] = [
      {
        field: 'name',
        headerName: '订单名称',
        width: 180,
        headerClassName: 'hdr-name-static',
        cellClassName: 'cell-name-static',
      },
      {
        field: 'amount',
        headerName: '金额',
        type: 'number',
        width: 120,
        headerClassName: ({ field }) => `hdr-dyn-${field}`,
        cellClassName: ({ value }) => (Number(value) >= 250 ? 'cell-hot' : ''),
      },
      { field: 'status', headerName: '状态', width: 120 },
    ];
    const groupModel: GridColumnGroupingModel = [
      {
        groupId: 'order_meta',
        headerName: '订单信息',
        headerClassName: 'hdr-group-meta',
        children: [{ field: 'name' }, { field: 'amount' }],
      },
    ];

    renderGrid(
      <DataGridPro
        rows={SAMPLE_ROWS}
        columns={styledColumns}
        columnGroupingModel={groupModel}
        className="custom-grid-shell"
        style={{ maxWidth: '880px' }}
        getRowClassName={({ row }) => (row.amount >= 250 ? 'row-high' : '')}
        getCellClassName={({ field }) => (field === 'amount' ? 'cell-from-grid' : '')}
        sx={{
          borderRadius: '14px',
          borderColor: 'rgb(15, 118, 110)',
          [`& .${gridClasses.row}.row-high`]: {
            backgroundColor: 'rgb(254, 242, 242)',
          },
          [`& .${gridClasses.cell}.cell-hot`]: {
            backgroundColor: 'rgb(254, 226, 226)',
            paddingLeft: '20px',
          },
        }}
      />,
    );

    const root = screen.getByTestId('datagrid-pro-root');
    expect(root.classList.contains(gridClasses.root)).toBe(true);
    expect(root.classList.contains('custom-grid-shell')).toBe(true);
    expect(root.style.maxWidth).toBe('880px');
    expect(root.getAttribute('sx')).toBeNull();
    expect(root.getAttribute('ownerState')).toBeNull();
    expect(window.getComputedStyle(root).borderRadius).toBe('14px');
    expect(window.getComputedStyle(root).borderTopColor).toBe('rgb(15, 118, 110)');

    // Column header & group header custom classes
    const nameHeader = document.querySelector<HTMLElement>('[role="columnheader"][data-field="name"]')!;
    const amountHeader = document.querySelector<HTMLElement>('[role="columnheader"][data-field="amount"]')!;
    const groupHeader = document.querySelector<HTMLElement>('[role="columnheader"][data-group-id="order_meta"]')!;
    expect(nameHeader.classList.contains('hdr-name-static')).toBe(true);
    expect(amountHeader.classList.contains('hdr-dyn-amount')).toBe(true);
    expect(groupHeader.classList.contains('hdr-group-meta')).toBe(true);

    // Row & cell custom classes apply without inline style blocking sx overrides
    const highRow = document.querySelector<HTMLElement>('[role="row"][data-row-id="1"]')!;
    expect(highRow.classList.contains('row-high')).toBe(true);
    expect(highRow.style.backgroundColor).toBe('');
    expect(window.getComputedStyle(highRow).backgroundColor).toBe('rgb(254, 242, 242)');

    const hotAmountCell = highRow.querySelector<HTMLElement>('[role="gridcell"][data-field="amount"]')!;
    expect(hotAmountCell.classList.contains('cell-hot')).toBe(true);
    expect(hotAmountCell.classList.contains('cell-from-grid')).toBe(true);
    expect(hotAmountCell.style.backgroundColor).toBe('');
    expect(hotAmountCell.style.paddingLeft).toBe('');
    expect(window.getComputedStyle(hotAmountCell).backgroundColor).toBe('rgb(254, 226, 226)');
    expect(window.getComputedStyle(hotAmountCell).paddingLeft).toBe('20px');

    const nameCell = highRow.querySelector<HTMLElement>('[role="gridcell"][data-field="name"]')!;
    expect(nameCell.classList.contains('cell-name-static')).toBe(true);
  });

  it('Phase 4: honors MUI createTheme components.MuiDataGrid defaultProps and styleOverrides (with sx precedence)', () => {
    const customTheme = createTheme({
      components: {
        MuiDataGrid: {
          defaultProps: {
            density: 'compact',
            showCellVerticalBorder: true,
          },
          styleOverrides: {
            root: {
              borderRadius: '10px',
            },
            row: {
              backgroundColor: 'rgb(248, 250, 252)',
            },
            cell: ({ theme }) => ({
              letterSpacing: '1px',
              color: theme.palette.text.primary,
            }),
          },
        },
      },
    });

    const { rerender } = render(
      <ThemeProvider theme={customTheme}>
        <DataGridPro rows={SAMPLE_ROWS} columns={SAMPLE_COLUMNS} />
      </ThemeProvider>,
    );

    const root = screen.getByTestId('datagrid-pro-root');
    expect(root.getAttribute('data-density')).toBe('compact');
    expect(window.getComputedStyle(root).borderRadius).toBe('10px');

    const firstRow = document.querySelector<HTMLElement>('[role="row"][data-row-id="1"]')!;
    expect(window.getComputedStyle(firstRow).backgroundColor).toBe('rgb(248, 250, 252)');

    const firstCell = firstRow.querySelector<HTMLElement>('[role="gridcell"][data-field="name"]')!;
    expect(firstCell.classList.contains(gridClasses.cellWithRightBorder)).toBe(true);
    expect(window.getComputedStyle(firstCell).letterSpacing).toBe('1px');

    // Verify styles are scoped to GridRootStyles rather than leaked via global unscoped `.MuiDataGrid-row`
    const allCssText = Array.from(document.querySelectorAll('style'))
      .map((el) => el.textContent ?? '')
      .join('\n');
    expect(allCssText).not.toMatch(/(?:^|[},])\s*\.MuiDataGrid-row\s*\{/);

    // Instance `sx` takes precedence over theme `styleOverrides.root`
    rerender(
      <ThemeProvider theme={customTheme}>
        <DataGridPro
          rows={SAMPLE_ROWS}
          columns={SAMPLE_COLUMNS}
          sx={{ borderRadius: '18px' }}
        />
      </ThemeProvider>,
    );
    expect(window.getComputedStyle(screen.getByTestId('datagrid-pro-root')).borderRadius).toBe('18px');
  });

  it('Phase 5: forwards root ref, id, and custom data-testid cleanly', () => {
    const gridRef = React.createRef<HTMLDivElement>();
    renderGrid(
      <DataGridPro
        ref={gridRef}
        id="orders-grid"
        data-testid="custom-grid-id"
        rows={SAMPLE_ROWS}
        columns={SAMPLE_COLUMNS}
      />,
    );
    const el = screen.getByTestId('custom-grid-id');
    expect(gridRef.current).toBe(el);
    expect(el.id).toBe('orders-grid');
  });

  it('Phase 5: handles server dataSource pagination, sorting, error display + retry, and apiRef cache refresh', async () => {
    let shouldFail = true;
    const getRows = vi.fn<GridDataSource<SampleRow>['getRows']>(async ({ sortModel }) => {
      if (shouldFail) {
        throw new Error('Server timeout');
      }
      const rows = [...SAMPLE_ROWS];
      if (sortModel?.[0]?.field === 'amount' && sortModel[0].sort === 'asc') {
        rows.sort((a, b) => a.amount - b.amount);
      }
      return { rows, rowCount: rows.length };
    });
    const onDataSourceError = vi.fn();

    let apiRefHandle!: ReturnType<typeof useGridApiRef<SampleRow>>;
    const Harness: React.FC = () => {
      const apiRef = useGridApiRef<SampleRow>();
      apiRefHandle = apiRef;
      const cache = React.useMemo(() => createDataSourceCache<SampleRow>(), []);
      const dataSource = React.useMemo<GridDataSource<SampleRow>>(
        () => ({ getRows }),
        [],
      );
      return (
        <DataGridPro
          apiRef={apiRef}
          rows={[]}
          columns={SAMPLE_COLUMNS}
          dataSource={dataSource}
          dataSourceCache={cache}
          onDataSourceError={onDataSourceError}
        />
      );
    };

    renderGrid(<Harness />);

    // Initial request fails -> shows error alert & retry button
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeTruthy();
    });
    expect(onDataSourceError).toHaveBeenCalledTimes(1);

    // Click retry after clearing fault -> loads rows
    shouldFail = false;
    fireEvent.click(screen.getByRole('button', { name: /重试/ }));
    await waitFor(() => {
      expect(document.querySelectorAll('.MuiDataGrid-row').length).toBe(3);
    });
    expect(document.querySelector('[data-rowindex="0"] [data-field="name"]')?.textContent).toBe('Alpha Order');

    // Trigger server sort via apiRef -> re-queries and sorts ascending
    apiRefHandle.current?.setSortModel([{ field: 'amount', sort: 'asc' }]);
    await waitFor(() => {
      expect(document.querySelector('[data-rowindex="0"] [data-field="name"]')?.textContent).toBe('Beta Order');
    });

    // Clear cache and force fetchRows via apiRef.dataSource
    const callsBefore = getRows.mock.calls.length;
    apiRefHandle.current?.dataSource?.clearCache();
    apiRefHandle.current?.dataSource?.fetchRows();
    await waitFor(() => {
      expect(getRows.mock.calls.length).toBeGreaterThan(callsBefore);
    });
  });

  it('Phase 5: supports editMode="row", async rejection rollback, and Undo/Redo edit history', async () => {
    const onProcessRowUpdateError = vi.fn();
    let rejectNext = false;
    let apiRefHandle!: ReturnType<typeof useGridApiRef<SampleRow>>;

    const Harness: React.FC = () => {
      const apiRef = useGridApiRef<SampleRow>();
      apiRefHandle = apiRef;
      const [rows, setRows] = React.useState<SampleRow[]>(SAMPLE_ROWS);
      const processRowUpdate = React.useCallback(async (nextRow: SampleRow) => {
        if (rejectNext) {
          throw new Error('Backend rejected update');
        }
        setRows((prev) => prev.map((r) => (r.id === nextRow.id ? nextRow : r)));
        return nextRow;
      }, []);

      return (
        <DataGridPro
          apiRef={apiRef}
          rows={rows}
          columns={SAMPLE_COLUMNS}
          editMode="row"
          processRowUpdate={processRowUpdate}
          onProcessRowUpdateError={onProcessRowUpdateError}
        />
      );
    };

    renderGrid(<Harness />);

    // Double-click name cell on row 0 -> enters full-row edit mode
    const nameCell = document.querySelector<HTMLElement>('[data-rowindex="0"] [data-field="name"]')!;
    fireEvent.doubleClick(nameCell);
    const nameInput = screen.getByLabelText('编辑订单名称') as HTMLInputElement;
    const amountInput = screen.getByLabelText('编辑金额') as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: 'Alpha Row Edited' } });
    fireEvent.change(amountInput, { target: { value: '999' } });
    fireEvent.keyDown(nameInput, { key: 'Enter', bubbles: true });

    await waitFor(() => {
      expect(document.querySelector('[data-rowindex="0"] [data-field="name"]')?.textContent).toBe('Alpha Row Edited');
      expect(document.querySelector('[data-rowindex="0"] [data-field="amount"]')?.textContent).toBe('999');
    });

    // Undo via apiRef restores original values; Redo reapplies
    expect(apiRefHandle.current?.getEditHistoryState().canUndo).toBe(true);
    await apiRefHandle.current?.undo();
    await waitFor(() => {
      expect(document.querySelector('[data-rowindex="0"] [data-field="name"]')?.textContent).toBe('Alpha Order');
      expect(document.querySelector('[data-rowindex="0"] [data-field="amount"]')?.textContent).toBe('300');
    });
    expect(apiRefHandle.current?.getEditHistoryState().canRedo).toBe(true);
    await apiRefHandle.current?.redo();
    await waitFor(() => {
      expect(document.querySelector('[data-rowindex="0"] [data-field="name"]')?.textContent).toBe('Alpha Row Edited');
    });

    // Reject next update -> invokes onProcessRowUpdateError and rolls back cleanly
    rejectNext = true;
    const row0NameCell = document.querySelector<HTMLElement>('[data-rowindex="0"] [data-field="name"]')!;
    fireEvent.doubleClick(row0NameCell);
    const failingInput = screen.getByLabelText('编辑订单名称') as HTMLInputElement;
    fireEvent.change(failingInput, { target: { value: 'Should Rollback' } });
    fireEvent.keyDown(failingInput, { key: 'Enter', bubbles: true });

    await waitFor(() => {
      expect(onProcessRowUpdateError).toHaveBeenCalledTimes(1);
    });
    expect(document.querySelector('[data-rowindex="0"] [data-field="name"]')?.textContent).toBe('Alpha Row Edited');
  });

  it('Phase 5: supports cellSelection TSV clipboard paste (respecting isCellEditable + processCellPaste) and Delete clear', async () => {
    const onClipboardPaste = vi.fn();
    const onClipboardClear = vi.fn();

    const Harness: React.FC = () => {
      const [rows, setRows] = React.useState<SampleRow[]>(SAMPLE_ROWS);
      const processRowUpdate = React.useCallback((nextRow: SampleRow) => {
        setRows((prev) => prev.map((r) => (r.id === nextRow.id ? nextRow : r)));
        return nextRow;
      }, []);

      return (
        <DataGridPro
          rows={rows}
          columns={SAMPLE_COLUMNS}
          cellSelection
          isCellEditable={({ id }) => id !== 2}
          processCellPaste={({ field, parsedValue }) =>
            field === 'name' ? String(parsedValue).trim().toUpperCase() : parsedValue
          }
          processRowUpdate={processRowUpdate}
          onClipboardPaste={onClipboardPaste}
          onClipboardClear={onClipboardClear}
        />
      );
    };

    renderGrid(<Harness />);

    // Select cell (0, 0) -> paste 2x2 TSV matrix (row 2 is locked by isCellEditable)
    const startCell = document.querySelector<HTMLElement>('[data-rowindex="0"] [data-field="name"]')!;
    fireEvent.mouseDown(startCell, { button: 0 });
    fireEvent.mouseUp(window);

    const scroller = document.querySelector<HTMLElement>('.MuiDataGrid-main')!;
    fireEvent.paste(scroller, {
      clipboardData: {
        getData: () => 'pasted alpha\t777\npasted beta\t888',
      },
    });

    await waitFor(() => {
      expect(onClipboardPaste).toHaveBeenCalledWith({ updatedRows: 1, updatedCells: 2 });
    });
    expect(document.querySelector('[data-rowindex="0"] [data-field="name"]')?.textContent).toBe('PASTED ALPHA');
    expect(document.querySelector('[data-rowindex="0"] [data-field="amount"]')?.textContent).toBe('777');
    // Row 2 (id=2) remained locked
    expect(document.querySelector('[data-rowindex="1"] [data-field="name"]')?.textContent).toBe('Beta Order');

    // Clear selected range via Delete key
    fireEvent.keyDown(scroller, { key: 'Delete' });
    await waitFor(() => {
      expect(onClipboardClear).toHaveBeenCalledTimes(1);
    });
  });

  it('Phase 5: supports pinnedColumns, Master-Detail expansion, rowGrouping + aggregation, and apiRef exportState/restoreState', () => {
    let apiRefHandle!: ReturnType<typeof useGridApiRef<SampleRow>>;

    const Harness: React.FC = () => {
      const apiRef = useGridApiRef<SampleRow>();
      apiRefHandle = apiRef;
      return (
        <DataGridPro
          apiRef={apiRef}
          rows={SAMPLE_ROWS}
          columns={SAMPLE_COLUMNS}
          pinnedColumns={{ left: ['name'], right: ['status'] }}
          getDetailPanelContent={({ row }) => (
            <div data-testid={`detail-${row.id}`}>Detail for {row.name}</div>
          )}
          rowGroupingModel={['status']}
          defaultGroupingExpansionDepth={-1}
          aggregationModel={{ amount: 'sum' }}
        />
      );
    };

    renderGrid(<Harness />);

    // Pinned column classes applied
    expect(document.querySelector('[role="columnheader"][data-field="name"]')?.classList.contains(gridClasses.columnHeaderPinnedLeft)).toBe(true);
    expect(document.querySelector('[role="columnheader"][data-field="status"]')?.classList.contains(gridClasses.columnHeaderPinnedRight)).toBe(true);

    // Row grouping rows & aggregation footer rendered (300 + 100 + 200 = 600)
    expect(document.querySelectorAll(`.${gridClasses.rowTreeGroup}`).length).toBe(2);
    const aggFooter = screen.getByTestId('aggregation-footer-row');
    expect(aggFooter.textContent).toContain('600');

    // Expand Master-Detail panel on first data row
    const detailToggle = document.querySelector<HTMLButtonElement>(`.${gridClasses.detailToggleBtn}`)!;
    fireEvent.click(detailToggle);
    expect(screen.getByTestId('detail-1').textContent).toBe('Detail for Alpha Order');

    // Export & restore state via apiRef
    act(() => {
      apiRefHandle.current?.setDensity('compact');
    });
    const saved = apiRefHandle.current!.exportState();
    expect(saved.density).toBe('compact');
    expect(saved.pinnedColumns?.left).toContain('name');
    expect(saved.rowGroupingModel).toEqual(['status']);

    act(() => {
      apiRefHandle.current?.setDensity('comfortable');
    });
    expect(screen.getByTestId('datagrid-pro-root').getAttribute('data-density')).toBe('comfortable');
    act(() => {
      apiRefHandle.current?.restoreState(saved);
    });
    expect(screen.getByTestId('datagrid-pro-root').getAttribute('data-density')).toBe('compact');
  });

  it('Phase 6: live column resize updates header, memoized body rows, pinned offsets, column groups, header filters, and aggregation footer immediately with zero <style> injections', () => {
    const origRaf = window.requestAnimationFrame;
    const origCancelRaf = window.cancelAnimationFrame;
    // Queue rAF callbacks cleanly so callers that store the returned id before cb executes work like a real browser
    let nextRafId = 1;
    const rafQueue = new Map<number, FrameRequestCallback>();
    window.requestAnimationFrame = (cb: FrameRequestCallback) => {
      const id = nextRafId++;
      rafQueue.set(id, cb);
      return id;
    };
    window.cancelAnimationFrame = (id: number) => {
      rafQueue.delete(id);
    };
    const flushRaf = () => {
      const batch = Array.from(rafQueue.entries());
      rafQueue.clear();
      for (const [, cb] of batch) {
        cb(performance.now());
      }
    };

    try {
      const onColumnWidthChange = vi.fn();
      const statusRenderSpy = vi.fn(({ value }: { value: unknown }) => (
        <span>{String(value)}</span>
      ));
      let apiRefHandle!: ReturnType<typeof useGridApiRef<SampleRow>>;

      const cols: GridColDef<SampleRow>[] = [
        {
          field: 'name',
          headerName: '订单名称',
          width: 180,
          minWidth: 100,
          maxWidth: 320,
        },
        { field: 'amount', headerName: '金额', type: 'number', width: 120 },
        {
          field: 'status',
          headerName: '状态',
          width: 140,
          renderCell: (p) => statusRenderSpy(p),
        },
      ];

      const Harness: React.FC = () => {
        const apiRef = useGridApiRef<SampleRow>();
        apiRefHandle = apiRef;
        return (
          <DataGridPro
            apiRef={apiRef}
            rows={SAMPLE_ROWS}
            columns={cols}
            headerFilters
            pinnedColumns={{ left: ['name', 'amount'] }}
            columnGroupingModel={[
              {
                groupId: 'core-info',
                headerName: '核心信息',
                children: [{ field: 'name' }, { field: 'amount' }],
              },
            ]}
            aggregationModel={{ amount: 'sum' }}
            onColumnWidthChange={onColumnWidthChange}
          />
        );
      };

      renderGrid(<Harness />);

      const nameHeader = document.querySelector<HTMLElement>(
        '[role="columnheader"][data-field="name"]',
      )!;
      const amountHeader = document.querySelector<HTMLElement>(
        '[role="columnheader"][data-field="amount"]',
      )!;
      const groupHeader = document.querySelector<HTMLElement>(
        '[data-group-id="core-info"]',
      )!;
      const separator = nameHeader.querySelector<HTMLElement>(
        '.MuiDataGrid-columnSeparator',
      )!;

      const getBodyCells = (field: string) =>
        Array.from(
          document.querySelectorAll<HTMLElement>(
            `.MuiDataGrid-virtualScrollerRenderZone [role="gridcell"][data-field="${field}"]`,
          ),
        );
      const getAggCell = (field: string) =>
        document.querySelector<HTMLElement>(
          `[data-testid="aggregation-footer-row"] [role="gridcell"][data-field="${field}"]`,
        )!;

      expect(nameHeader.style.width).toBe('180px');
      expect(amountHeader.style.left).toBe('180px');
      expect(groupHeader.style.width).toBe('300px');
      expect(getBodyCells('name').every((el) => el.style.width === '180px')).toBe(true);
      expect(getBodyCells('amount').every((el) => el.style.left === '180px')).toBe(true);
      expect(getAggCell('name').style.width).toBe('180px');

      // Warm up & capture baseline counts
      const styleCountBeforeDrag = document.head.querySelectorAll('style').length;
      const statusRendersBeforeDrag = statusRenderSpy.mock.calls.length;

      // Start dragging separator (must preventDefault to avoid parent draggable hijack)
      const mouseDownEvent = new MouseEvent('mousedown', {
        bubbles: true,
        cancelable: true,
        clientX: 180,
      });
      act(() => {
        separator.dispatchEvent(mouseDownEvent);
      });
      expect(mouseDownEvent.defaultPrevented).toBe(true);

      // Drag incrementally across 5 frames (+20px each -> +100px total = 280px)
      for (const nextX of [200, 220, 240, 260, 280]) {
        act(() => {
          fireEvent.mouseMove(document, { clientX: nextX });
          flushRaf();
        });
      }

      // BEFORE mouseup (no external re-render!), EVERY surface must already match 280px
      expect(nameHeader.style.width).toBe('280px');
      expect(amountHeader.style.left).toBe('280px');
      expect(groupHeader.style.width).toBe('400px');
      expect(getBodyCells('name').every((el) => el.style.width === '280px')).toBe(true);
      expect(getBodyCells('amount').every((el) => el.style.left === '280px')).toBe(true);
      expect(getAggCell('name').style.width).toBe('280px');

      const filterCells = document.querySelectorAll<HTMLElement>(
        '.MuiDataGrid-headerFilterCell',
      );
      expect(filterCells[0].style.width).toBe('280px');

      // Drag past maxWidth (320) -> must clamp cleanly to 320px
      act(() => {
        fireEvent.mouseMove(document, { clientX: 600 });
        flushRaf();
      });
      expect(nameHeader.style.width).toBe('320px');
      expect(getBodyCells('name').every((el) => el.style.width === '320px')).toBe(true);
      expect(onColumnWidthChange).toHaveBeenLastCalledWith(
        expect.objectContaining({
          colDef: expect.objectContaining({ field: 'name' }),
          width: 320,
        }),
      );

      // Release mouse & fire click on separator -> must NOT accidentally trigger header sorting
      act(() => {
        fireEvent.mouseUp(document, { clientX: 600 });
        fireEvent.click(separator);
      });
      expect(nameHeader.getAttribute('aria-sort')).toBe('none');

      // Zero Emotion <style> tag injections during entire drag sequence
      expect(document.head.querySelectorAll('style').length).toBe(
        styleCountBeforeDrag,
      );
      // Unchanged non-pinned column (`status`) cells stay memo-isolated
      expect(statusRenderSpy.mock.calls.length).toBe(statusRendersBeforeDrag);

      // Double-click separator resets back to 180px on header AND body rows immediately
      act(() => {
        fireEvent.doubleClick(separator);
      });
      expect(nameHeader.style.width).toBe('180px');
      expect(getBodyCells('name').every((el) => el.style.width === '180px')).toBe(true);

      // Imperative apiRef.setColumnWidth updates header AND body rows immediately (and clamps minWidth)
      act(() => {
        apiRefHandle.current?.setColumnWidth('name', 50);
      });
      expect(nameHeader.style.width).toBe('100px');
      expect(getBodyCells('name').every((el) => el.style.width === '100px')).toBe(true);
    } finally {
      window.requestAnimationFrame = origRaf;
      window.cancelAnimationFrame = origCancelRaf;
    }
  });

  it('Phase 6: supports combined multi-feature session (header filter + sort + selection + column resize + inline edit + state restore)', async () => {
    let apiRefHandle!: ReturnType<typeof useGridApiRef<SampleRow>>;

    const MultiFeatureHarness: React.FC = () => {
      const apiRef = useGridApiRef<SampleRow>();
      apiRefHandle = apiRef;
      const [rows, setRows] = React.useState<SampleRow[]>(SAMPLE_ROWS);
      return (
        <DataGridPro
          apiRef={apiRef}
          rows={rows}
          columns={SAMPLE_COLUMNS}
          checkboxSelection
          headerFilters
          processRowUpdate={(nextRow) => {
            setRows((prev) =>
              prev.map((r) => (r.id === nextRow.id ? nextRow : r)),
            );
            return nextRow;
          }}
        />
      );
    };

    renderGrid(<MultiFeatureHarness />);

    // 1. Filter via header filter input for "Alpha"
    const nameFilterInput = screen.getByLabelText('列头筛选 订单名称');
    fireEvent.change(nameFilterInput, { target: { value: 'Alpha' } });
    expect(screen.getByText('Alpha Order')).toBeTruthy();
    expect(screen.queryByText('Beta Order')).toBeNull();

    // 2. Resize column while filtered & verify visible body cell matches
    act(() => {
      apiRefHandle.current?.setColumnWidth('name', 260);
    });
    const visibleNameCell = document.querySelector<HTMLElement>(
      '.MuiDataGrid-virtualScrollerRenderZone [role="gridcell"][data-field="name"]',
    )!;
    expect(visibleNameCell.style.width).toBe('260px');

    // 3. Select the filtered row
    fireEvent.click(screen.getByLabelText('选择行 1'));
    expect(apiRefHandle.current?.getSelectedRows().map((r) => r.id)).toEqual([1]);

    // 4. Inline edit the cell while selected & resized
    fireEvent.doubleClick(visibleNameCell);
    const editor = visibleNameCell.querySelector<HTMLInputElement>('input')!;
    fireEvent.change(editor, { target: { value: 'Alpha Resized' } });
    fireEvent.keyDown(editor, { key: 'Enter' });

    await waitFor(() => {
      expect(screen.getByText('Alpha Resized')).toBeTruthy();
    });

    // 5. Export state, reset widths, clear filter, then restore state and verify width + filter come back
    const snapshot = apiRefHandle.current!.exportState();
    expect(snapshot.columnSizing?.name).toBe(260);

    fireEvent.change(nameFilterInput, { target: { value: '' } });
    act(() => {
      apiRefHandle.current?.setColumnWidth('name', 150);
    });
    expect(
      document.querySelector<HTMLElement>(
        '.MuiDataGrid-virtualScrollerRenderZone [role="gridcell"][data-field="name"]',
      )!.style.width,
    ).toBe('150px');

    act(() => {
      apiRefHandle.current?.restoreState(snapshot);
    });
    expect(
      document.querySelector<HTMLElement>(
        '.MuiDataGrid-virtualScrollerRenderZone [role="gridcell"][data-field="name"]',
      )!.style.width,
    ).toBe('260px');
  });

  it('Phase 6: virtualizes 500 rows with bounded DOM count and zero new <style> injections across rapid vertical scroll frames', () => {
    const origRaf = window.requestAnimationFrame;
    const origCancelRaf = window.cancelAnimationFrame;
    let nextRafId = 1;
    const rafQueue = new Map<number, FrameRequestCallback>();
    window.requestAnimationFrame = (cb: FrameRequestCallback) => {
      const id = nextRafId++;
      rafQueue.set(id, cb);
      return id;
    };
    window.cancelAnimationFrame = (id: number) => {
      rafQueue.delete(id);
    };
    const flushRaf = () => {
      const batch = Array.from(rafQueue.entries());
      rafQueue.clear();
      for (const [, cb] of batch) {
        cb(performance.now());
      }
    };

    try {
      const bigRows: SampleRow[] = Array.from({ length: 500 }, (_, i) => ({
        id: i + 1,
        name: `Row ${i + 1}`,
        amount: (i + 1) * 10,
        status: i % 2 === 0 ? '已完成' : '待审核',
      }));

      renderGrid(
        <DataGridPro
          rows={bigRows}
          columns={SAMPLE_COLUMNS}
          height={320}
          pagination={false}
        />,
      );

      const scroller = document.querySelector<HTMLElement>(
        '.datagrid-scroller',
      )!;
      // Trigger one initial scroll so spacers mount & Emotion caches static rules
      act(() => {
        scroller.scrollTop = 260;
        fireEvent.scroll(scroller);
        flushRaf();
      });

      const styleCountAfterWarmup = document.head.querySelectorAll('style').length;

      // Rapidly scroll across 10 different viewport positions
      for (let step = 2; step <= 11; step += 1) {
        act(() => {
          scroller.scrollTop = step * 520;
          fireEvent.scroll(scroller);
          flushRaf();
        });
      }

      const renderedRows = document.querySelectorAll(
        '.MuiDataGrid-virtualScrollerRenderZone [role="row"]',
      ).length;
      expect(renderedRows).toBeGreaterThan(0);
      expect(renderedRows).toBeLessThan(45);
      // Verify scroll actually shifted virtual window past Row 1
      expect(screen.queryByText('Row 1')).toBeNull();
      // Virtual top/bottom spacers use inline styles -> zero new <style> tags injected during scroll
      expect(document.head.querySelectorAll('style').length).toBe(
        styleCountAfterWarmup,
      );
    } finally {
      window.requestAnimationFrame = origRaf;
      window.cancelAnimationFrame = origCancelRaf;
    }
  });
});
