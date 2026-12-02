import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import Dialog from '@mui/material/Dialog';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { DataGridPro, GridActionsCellItem } from './index';
import type { GridColDef } from './types';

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
});
