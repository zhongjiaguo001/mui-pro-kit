import { useCallback } from 'react';
import type {
  GridColDef,
  GridColumnGroupingModel,
  GridExportOptions,
  GridValidRowModel,
} from '../types';
import { serializeRowsToCsv } from './gridCore';
import { normalizeExportOptions } from './gridApiHelpers';
import type { DataGridReactTable } from './useDataGridPro';

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface UseGridExportOptions<R extends GridValidRowModel> {
  table: DataGridReactTable<R>;
  getVisibleDataColDefs: () => GridColDef<R>[];
  columnGroupingModel?: GridColumnGroupingModel;
  rowSpanning?: boolean;
  pivotMode: boolean;
  csvFileName?: string;
  excelFileName?: string;
  onExport?: (info: {
    format: 'xlsx' | 'csv' | 'json';
    rowCount: number;
    selectedOnly: boolean;
  }) => void;
}

export interface UseGridExportResult {
  handleExportCsv: (options?: boolean | GridExportOptions) => void;
  handleExportXlsx: (options?: boolean | GridExportOptions) => Promise<void>;
  handleExportJson: (options?: boolean | GridExportOptions) => Promise<void>;
}

/**
 * Encapsulates CSV (UTF-8 BOM), native OOXML `.xlsx` (lazy-loaded), and JSON
 * file exports for DataGridPro.
 */
export function useGridExport<R extends GridValidRowModel>({
  table,
  getVisibleDataColDefs,
  columnGroupingModel,
  rowSpanning,
  pivotMode,
  csvFileName,
  excelFileName,
  onExport,
}: UseGridExportOptions<R>): UseGridExportResult {
  const handleExportCsv = useCallback(
    (options?: boolean | GridExportOptions) => {
      const { selectedOnly = false, fileName } = normalizeExportOptions(options);
      const exportRows = selectedOnly
        ? table.getSelectedRowModel().rows.map((r) => r.original)
        : table.getPrePaginatedRowModel().rows.map((r) => r.original);
      const visibleCols = getVisibleDataColDefs();
      const csvContent = serializeRowsToCsv(exportRows, visibleCols);
      const blob = new Blob([csvContent], {
        type: 'text/csv;charset=utf-8;',
      });
      triggerBlobDownload(
        blob,
        `${fileName ?? csvFileName ?? 'datagrid-export'}.csv`,
      );
      onExport?.({ format: 'csv', rowCount: exportRows.length, selectedOnly });
    },
    [csvFileName, getVisibleDataColDefs, onExport, table],
  );

  const handleExportXlsx = useCallback(
    async (options?: boolean | GridExportOptions) => {
      const {
        selectedOnly = false,
        fileName,
        sheetName = '订单台账',
      } = normalizeExportOptions(options);
      const exportRows = selectedOnly
        ? table.getSelectedRowModel().rows.map((r) => r.original)
        : table.getPrePaginatedRowModel().rows.map((r) => r.original);
      const visibleCols = getVisibleDataColDefs();
      const { serializeRowsToXlsxBytes } = await import('./xlsxExport');
      const bytes = serializeRowsToXlsxBytes(exportRows, visibleCols, sheetName, {
        columnGroupingModel,
        rowSpanning: Boolean(rowSpanning && !pivotMode),
      });
      const blob = new Blob([bytes.buffer as ArrayBuffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const baseName =
        fileName ?? excelFileName ?? csvFileName ?? 'datagrid-export';
      triggerBlobDownload(blob, `${baseName}.xlsx`);
      onExport?.({ format: 'xlsx', rowCount: exportRows.length, selectedOnly });
    },
    [
      columnGroupingModel,
      csvFileName,
      excelFileName,
      getVisibleDataColDefs,
      onExport,
      pivotMode,
      rowSpanning,
      table,
    ],
  );

  const handleExportJson = useCallback(
    async (options?: boolean | GridExportOptions) => {
      const { selectedOnly = false, fileName } = normalizeExportOptions(options);
      const exportRows = selectedOnly
        ? table.getSelectedRowModel().rows.map((r) => r.original)
        : table.getPrePaginatedRowModel().rows.map((r) => r.original);
      const visibleCols = getVisibleDataColDefs();
      const { serializeRowsToJson } = await import('./xlsxExport');
      const jsonContent = serializeRowsToJson(exportRows, visibleCols);
      const blob = new Blob([jsonContent], {
        type: 'application/json;charset=utf-8;',
      });
      triggerBlobDownload(
        blob,
        `${fileName ?? csvFileName ?? 'datagrid-export'}.json`,
      );
      onExport?.({ format: 'json', rowCount: exportRows.length, selectedOnly });
    },
    [csvFileName, getVisibleDataColDefs, onExport, table],
  );

  return {
    handleExportCsv,
    handleExportXlsx,
    handleExportJson,
  };
}
