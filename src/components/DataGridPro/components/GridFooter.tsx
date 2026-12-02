import React from 'react';
import Box from '@mui/material/Box';
import TablePagination from '@mui/material/TablePagination';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import type { GridCellRangeStats, GridSlotComponent } from '../types';
import {
  GRID_ZH_CN_LOCALE_TEXT,
  type GridLocaleText,
} from '../core/localeText';
import { renderGridSlot } from '../core/gridApiHelpers';

export interface GridFooterProps {
  totalFilteredRows: number;
  totalRows: number;
  loadedRowCount?: number;
  serverMode?: boolean;
  selectedCount: number;
  paginationEnabled: boolean;
  hideSelectedRowCount?: boolean;
  page: number;
  pageSize: number;
  pageSizeOptions: number[];
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  treeVisibleRowCount?: number | null;
  hierarchyMode?: 'tree' | 'rowGrouping' | null;
  cellRangeStats?: GridCellRangeStats | null;
  localeText?: GridLocaleText;
  paginationSlot?: GridSlotComponent;
  paginationSlotProps?: Record<string, unknown>;
}

export function GridFooter({
  totalFilteredRows,
  totalRows,
  loadedRowCount,
  serverMode = false,
  selectedCount,
  paginationEnabled,
  hideSelectedRowCount = false,
  page,
  pageSize,
  pageSizeOptions,
  onPageChange,
  onPageSizeChange,
  treeVisibleRowCount,
  hierarchyMode = null,
  cellRangeStats = null,
  localeText = GRID_ZH_CN_LOCALE_TEXT,
  paginationSlot,
  paginationSlotProps,
}: GridFooterProps) {
  const theme = useTheme();
  const showRangeStats =
    cellRangeStats !== null && cellRangeStats.cellCount > 1;
  const isProgressiveLazy =
    !paginationEnabled &&
    typeof loadedRowCount === 'number' &&
    totalRows > loadedRowCount;

  const safePageSizeOptions =
    pageSizeOptions.length > 0 ? pageSizeOptions : [10, 25, 50, 100];
  const safePageSize =
    Number.isFinite(pageSize) && pageSize > 0
      ? pageSize
      : (safePageSizeOptions[0] ?? 10);
  const effectivePageSizeOptions = safePageSizeOptions.includes(safePageSize)
    ? safePageSizeOptions
    : [...safePageSizeOptions, safePageSize].sort((a, b) => a - b);

  const customPagination = paginationEnabled
    ? renderGridSlot(
        paginationSlot,
        {
          count: totalFilteredRows,
          page,
          pageSize: safePageSize,
          pageSizeOptions: effectivePageSizeOptions,
          onPageChange,
          onPageSizeChange,
          localeText,
        },
        paginationSlotProps,
      )
    : undefined;

  return (
    <Box
      className="MuiDataGrid-footerContainer"
      sx={{
        minHeight: 52,
        px: 1.5,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 1,
        borderTop: '1px solid var(--DataGrid-rowBorderColor, #E0E0E0)',
        bgcolor: 'var(--DataGrid-containerBackground, #FFFFFF)',
      }}
    >
      {/* Left: MUI X MuiDataGrid-selectedRowCount + Live Cell Range Statistics */}
      <Box
        className="MuiDataGrid-selectedRowCount"
        sx={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 1.5,
          fontSize: '0.875rem',
          color: theme.palette.text.primary,
        }}
      >
        {selectedCount > 0 && !hideSelectedRowCount ? (
          <Typography
            component="span"
            className="tabular-nums"
            sx={{ fontSize: '0.875rem', color: theme.palette.text.primary }}
          >
            {localeText.footerRowSelected(selectedCount)}
          </Typography>
        ) : (
          <Typography
            component="span"
            className="tabular-nums"
            sx={{ fontSize: '0.875rem', color: theme.palette.text.secondary }}
          >
            {typeof treeVisibleRowCount === 'number'
              ? hierarchyMode === 'rowGrouping'
                ? localeText.footerRowGroupingRows(
                    treeVisibleRowCount,
                    totalFilteredRows,
                  )
                : localeText.footerTreeDataRows(
                    treeVisibleRowCount,
                    totalFilteredRows,
                  )
              : isProgressiveLazy
                ? localeText.footerLoadedRows(loadedRowCount, totalRows)
                : serverMode
                  ? localeText.footerServerModeRows(totalFilteredRows)
                  : totalFilteredRows !== totalRows
                    ? localeText.footerTotalVisibleRows(
                        totalFilteredRows,
                        totalRows,
                      )
                    : localeText.footerTotalRows(totalRows)}
          </Typography>
        )}

        {showRangeStats && cellRangeStats && (
          <Box
            data-testid="cell-range-stats"
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 1,
              pl: 1.25,
              borderLeft: `1px solid ${theme.palette.divider}`,
              fontSize: '0.8125rem',
              color: theme.palette.primary.main,
            }}
          >
            <Typography
              component="span"
              className="font-mono-tabular"
              sx={{
                fontSize: '0.8125rem',
                fontWeight: 500,
                color: theme.palette.primary.main,
              }}
            >
              {localeText.footerCellRangeStats(
                cellRangeStats.cellCount,
                cellRangeStats.numericCount > 0 ? cellRangeStats.sum : null,
                cellRangeStats.numericCount > 0 ? cellRangeStats.avg : null,
              )}
            </Typography>
          </Box>
        )}
      </Box>

      {/* Right: Custom pagination slot or Native MUI TablePagination */}
      {paginationEnabled &&
        (customPagination !== undefined ? (
          customPagination
        ) : (
          <TablePagination
            component="div"
            count={totalFilteredRows}
            page={Math.min(
              Math.max(0, page),
              Math.max(0, Math.ceil(totalFilteredRows / safePageSize) - 1),
            )}
            onPageChange={(_, nextPage) => onPageChange(nextPage)}
            rowsPerPage={safePageSize}
            onRowsPerPageChange={(e) => {
              onPageSizeChange(Number(e.target.value));
            }}
            rowsPerPageOptions={effectivePageSizeOptions}
            labelRowsPerPage={localeText.MuiTablePagination.labelRowsPerPage}
            labelDisplayedRows={localeText.MuiTablePagination.labelDisplayedRows}
            showFirstButton
            showLastButton
            sx={{
              border: 'none',
              '& .MuiTablePagination-toolbar': {
                minHeight: 52,
                px: 0,
              },
              '& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows': {
                m: 0,
              },
            }}
          />
        ))}
    </Box>
  );
}
