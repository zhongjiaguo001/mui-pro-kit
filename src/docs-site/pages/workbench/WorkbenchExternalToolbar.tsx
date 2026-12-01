import React, { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Divider,
  IconButton,
  InputAdornment,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import BarChartIcon from '@mui/icons-material/BarChart';
import CheckIcon from '@mui/icons-material/Check';
import CloseIcon from '@mui/icons-material/Close';
import DataObjectIcon from '@mui/icons-material/DataObject';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import FilterListIcon from '@mui/icons-material/FilterList';
import PivotTableChartIcon from '@mui/icons-material/PivotTableChart';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import RedoIcon from '@mui/icons-material/Redo';
import SaveAltIcon from '@mui/icons-material/SaveAlt';
import SearchIcon from '@mui/icons-material/Search';
import TableRowsIcon from '@mui/icons-material/TableRows';
import TableViewOutlinedIcon from '@mui/icons-material/TableViewOutlined';
import UndoIcon from '@mui/icons-material/Undo';
import ViewColumnIcon from '@mui/icons-material/ViewColumn';
import ViewHeadlineIcon from '@mui/icons-material/ViewHeadline';
import ViewSidebarOutlinedIcon from '@mui/icons-material/ViewSidebarOutlined';
import ViewStreamIcon from '@mui/icons-material/ViewStream';
import {
  parseQuickFilterInput,
  type GridApiPro,
  type GridDensity,
  type GridEditHistorySummary,
  type GridRowId,
  type GridSidebarPanel,
  type GridStateSnapshot,
} from '../../../components/DataGridPro';
import type { EnterpriseOrder } from '../../../data/enterpriseOrders';

export interface WorkbenchExternalToolbarProps {
  apiRef: React.MutableRefObject<GridApiPro<EnterpriseOrder> | null>;
  gridSnapshot: GridStateSnapshot | null;
  englishLocale: boolean;
  pivotMode: boolean;
  chartsPanelOpen: boolean;
  sidebarPanel: GridSidebarPanel | null;
  editHistoryState: GridEditHistorySummary;
  onDeleteSelected: (ids: GridRowId[]) => void;
}

export const WorkbenchExternalToolbar: React.FC<WorkbenchExternalToolbarProps> =
  React.memo(
    ({
      apiRef,
      gridSnapshot,
      englishLocale,
      pivotMode,
      chartsPanelOpen,
      sidebarPanel,
      editHistoryState,
      onDeleteSelected,
    }) => {
      const theme = useTheme();
      const isDark = theme.palette.mode === 'dark';

      // Localized toolbar-only UI state so opening menus or typing does not re-render WorkbenchPage
      const [densityAnchor, setDensityAnchor] = useState<HTMLElement | null>(
        null,
      );
      const [exportAnchor, setExportAnchor] = useState<HTMLElement | null>(
        null,
      );
      const snapshotQuickFilterText = (
        gridSnapshot?.filterModel.quickFilterValues ?? []
      ).join(' ');
      const [draftSearch, setDraftSearch] = useState<{
        synced: string;
        raw: string;
      }>({ synced: snapshotQuickFilterText, raw: snapshotQuickFilterText });
      const searchValue =
        draftSearch.synced === snapshotQuickFilterText
          ? draftSearch.raw
          : snapshotQuickFilterText;

      const selectedRowIds = gridSnapshot?.rowSelectionModel ?? [];
      const activeFilterItemCount = useMemo(
        () =>
          (gridSnapshot?.filterModel.items ?? []).filter((item) => {
            if (item.operator === 'isEmpty' || item.operator === 'isNotEmpty') {
              return true;
            }
            if (Array.isArray(item.value)) return item.value.length > 0;
            return (
              item.value !== undefined &&
              item.value !== null &&
              String(item.value).trim() !== ''
            );
          }).length,
        [gridSnapshot?.filterModel.items],
      );
      const hiddenColCount = useMemo(
        () =>
          Object.values(gridSnapshot?.columnVisibilityModel ?? {}).filter(
            (v) => v === false,
          ).length,
        [gridSnapshot?.columnVisibilityModel],
      );
      const currentDensity: GridDensity = gridSnapshot?.density ?? 'standard';

      const activeHighlightSx = {
        borderColor: alpha(theme.palette.primary.main, isDark ? 0.55 : 0.45),
        bgcolor: alpha(theme.palette.primary.main, isDark ? 0.18 : 0.08),
        color: theme.palette.primary.main,
      };
      const controlBtnSx = {
        height: 32,
        px: 1.25,
        minWidth: 'auto',
        fontSize: '0.8rem',
        fontWeight: 500,
        color: 'text.primary',
        borderColor: 'divider',
        bgcolor: 'background.paper',
        whiteSpace: 'nowrap',
        '&:hover': {
          borderColor: alpha(theme.palette.text.primary, 0.28),
          bgcolor: 'action.hover',
          color: 'text.primary',
        },
      };

      if (selectedRowIds.length > 0) {
        return (
          <Box
            data-testid="external-selection-bar"
            sx={{
              minHeight: 44,
              px: 1.5,
              py: 0.75,
              borderRadius: '6px',
              bgcolor: alpha(theme.palette.primary.main, isDark ? 0.16 : 0.08),
              border: `1px solid ${alpha(theme.palette.primary.main, isDark ? 0.42 : 0.3)}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 1,
            }}
          >
            <Typography
              className="tabular-nums"
              sx={{
                fontSize: '0.825rem',
                fontWeight: 600,
                color: 'primary.main',
              }}
            >
              {englishLocale
                ? `${selectedRowIds.length} row(s) selected`
                : `已选择 ${selectedRowIds.length} 笔订单`}
            </Typography>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 0.75,
                flexWrap: 'wrap',
              }}
            >
              <Button
                size="small"
                variant="outlined"
                startIcon={<TableViewOutlinedIcon sx={{ fontSize: 16 }} />}
                onClick={() =>
                  apiRef.current?.exportDataAsExcel({
                    selectedOnly: true,
                    fileName: 'enterprise-orders-selected',
                  })
                }
                sx={controlBtnSx}
              >
                {englishLocale ? 'Export Excel' : '导出选中 Excel'}
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={<SaveAltIcon sx={{ fontSize: 16 }} />}
                onClick={() =>
                  apiRef.current?.exportDataAsCsv({
                    selectedOnly: true,
                    fileName: 'enterprise-orders-selected',
                  })
                }
                sx={controlBtnSx}
              >
                {englishLocale ? 'Export CSV' : '导出选中 CSV'}
              </Button>
              <Button
                size="small"
                variant="outlined"
                color="error"
                startIcon={<DeleteOutlineIcon sx={{ fontSize: 16 }} />}
                onClick={() => {
                  onDeleteSelected(selectedRowIds);
                  apiRef.current?.setRowSelectionModel([]);
                }}
                sx={{
                  height: 32,
                  px: 1.25,
                  fontSize: '0.8rem',
                  fontWeight: 500,
                  bgcolor: 'background.paper',
                }}
              >
                {englishLocale ? 'Delete selected' : '删除选中'}
              </Button>
              <Button
                size="small"
                variant="text"
                onClick={() => apiRef.current?.setRowSelectionModel([])}
                sx={{
                  height: 32,
                  fontSize: '0.8rem',
                  color: 'text.secondary',
                }}
              >
                {englishLocale ? 'Clear' : '取消选择'}
              </Button>
            </Box>
          </Box>
        );
      }

      return (
        <Box
          data-testid="external-grid-toolbar"
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 1.25,
          }}
        >
          {/* Left: Clean external quick filter input */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              flex: '1 1 260px',
              maxWidth: 360,
            }}
          >
            <TextField
              size="small"
              fullWidth
              value={searchValue}
              placeholder={
                englishLocale
                  ? 'Search order, customer, region...'
                  : '搜索订单号、客户、区域或负责人...'
              }
              onChange={(e) => {
                const nextVal = e.target.value;
                const parsed = parseQuickFilterInput(nextVal);
                setDraftSearch({ synced: parsed.join(' '), raw: nextVal });
                apiRef.current?.setQuickFilterValues(parsed);
              }}
              sx={{
                '& .MuiOutlinedInput-root': {
                  height: 32,
                  fontSize: '0.8125rem',
                  bgcolor: 'background.paper',
                  borderRadius: '6px',
                  '& fieldset': { borderColor: theme.palette.divider },
                  '&:hover fieldset': {
                    borderColor: alpha(theme.palette.text.primary, 0.28),
                  },
                  '&.Mui-focused fieldset': {
                    borderColor: theme.palette.primary.main,
                    borderWidth: 1,
                  },
                },
              }}
              slotProps={{
                input: {
                  'aria-label': englishLocale ? 'Search table' : '外部快速搜索',
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon
                        sx={{ fontSize: 16, color: 'text.disabled' }}
                      />
                    </InputAdornment>
                  ),
                  endAdornment: searchValue ? (
                    <InputAdornment position="end">
                      <IconButton
                        size="small"
                        aria-label={englishLocale ? 'Clear search' : '清空搜索'}
                        onClick={() => {
                          setDraftSearch({ synced: '', raw: '' });
                          apiRef.current?.setQuickFilterValues([]);
                        }}
                        edge="end"
                        sx={{ p: 0.25 }}
                      >
                        <CloseIcon sx={{ fontSize: 14 }} />
                      </IconButton>
                    </InputAdornment>
                  ) : null,
                },
              }}
            />
          </Box>

          {/* Right: Minimalist external controls powered by apiRef & controlled props */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 0.75,
              flexWrap: 'wrap',
            }}
          >
            <Button
              size="small"
              variant="outlined"
              startIcon={<FilterListIcon sx={{ fontSize: 16 }} />}
              onClick={(e) =>
                apiRef.current?.showFilterPanel(undefined, e.currentTarget)
              }
              sx={{
                ...controlBtnSx,
                ...(activeFilterItemCount > 0 ? activeHighlightSx : {}),
              }}
            >
              {englishLocale ? 'Filters' : '筛选'}
              {activeFilterItemCount > 0 ? ` (${activeFilterItemCount})` : ''}
            </Button>

            <Button
              size="small"
              variant="outlined"
              startIcon={<ViewColumnIcon sx={{ fontSize: 16 }} />}
              onClick={(e) =>
                apiRef.current?.showColumnsPanel(e.currentTarget)
              }
              sx={{
                ...controlBtnSx,
                ...(hiddenColCount > 0 ? activeHighlightSx : {}),
              }}
            >
              {englishLocale ? 'Columns' : '列设置'}
              {hiddenColCount > 0 ? ` (${hiddenColCount})` : ''}
            </Button>

            <Button
              size="small"
              variant="outlined"
              startIcon={
                currentDensity === 'compact' ? (
                  <ViewHeadlineIcon sx={{ fontSize: 16 }} />
                ) : currentDensity === 'comfortable' ? (
                  <ViewStreamIcon sx={{ fontSize: 16 }} />
                ) : (
                  <TableRowsIcon sx={{ fontSize: 16 }} />
                )
              }
              onClick={(e) => setDensityAnchor(e.currentTarget)}
              sx={controlBtnSx}
            >
              {englishLocale ? 'Density' : '密度'}
            </Button>
            {Boolean(densityAnchor) && (
              <Menu
                anchorEl={densityAnchor}
                open={Boolean(densityAnchor)}
                onClose={() => setDensityAnchor(null)}
                slotProps={{
                  paper: {
                    elevation: 6,
                    sx: { minWidth: 152, borderRadius: '6px', mt: 0.5 },
                  },
                }}
              >
                {(
                  [
                    {
                      value: 'compact',
                      label: englishLocale ? 'Compact' : '紧凑',
                      hint: '36px',
                    },
                    {
                      value: 'standard',
                      label: englishLocale ? 'Standard' : '标准',
                      hint: '52px',
                    },
                    {
                      value: 'comfortable',
                      label: englishLocale ? 'Comfortable' : '宽松',
                      hint: '67px',
                    },
                  ] as Array<{
                    value: GridDensity;
                    label: string;
                    hint: string;
                  }>
                ).map((opt) => (
                  <MenuItem
                    key={opt.value}
                    selected={currentDensity === opt.value}
                    onClick={() => {
                      apiRef.current?.setDensity(opt.value);
                      setDensityAnchor(null);
                    }}
                  >
                    <ListItemIcon sx={{ minWidth: 26 }}>
                      {currentDensity === opt.value ? (
                        <CheckIcon fontSize="small" color="primary" />
                      ) : null}
                    </ListItemIcon>
                    <ListItemText
                      primary={opt.label}
                      secondary={opt.hint}
                      slotProps={{
                        primary: { sx: { fontSize: '0.84rem' } },
                        secondary: {
                          sx: {
                            fontSize: '0.72rem',
                            fontFamily: 'JetBrains Mono, monospace',
                          },
                        },
                      }}
                    />
                  </MenuItem>
                ))}
              </Menu>
            )}

            <Button
              size="small"
              variant="outlined"
              startIcon={<SaveAltIcon sx={{ fontSize: 16 }} />}
              onClick={(e) => setExportAnchor(e.currentTarget)}
              sx={controlBtnSx}
            >
              {englishLocale ? 'Export' : '导出'}
            </Button>
            {Boolean(exportAnchor) && (
              <Menu
                anchorEl={exportAnchor}
                open={Boolean(exportAnchor)}
                onClose={() => setExportAnchor(null)}
                slotProps={{
                  paper: {
                    elevation: 6,
                    sx: { minWidth: 176, borderRadius: '6px', mt: 0.5 },
                  },
                }}
              >
                <MenuItem
                  onClick={() => {
                    apiRef.current?.exportDataAsExcel();
                    setExportAnchor(null);
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 28 }}>
                    <TableViewOutlinedIcon
                      fontSize="small"
                      sx={{ color: 'success.main' }}
                    />
                  </ListItemIcon>
                  <ListItemText
                    primary={
                      englishLocale
                        ? 'Download Excel (.xlsx)'
                        : '导出 Excel (.xlsx)'
                    }
                    slotProps={{ primary: { sx: { fontSize: '0.84rem' } } }}
                  />
                </MenuItem>
                <MenuItem
                  onClick={() => {
                    apiRef.current?.exportDataAsCsv();
                    setExportAnchor(null);
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 28 }}>
                    <SaveAltIcon fontSize="small" />
                  </ListItemIcon>
                  <ListItemText
                    primary={englishLocale ? 'Download CSV' : '导出 CSV'}
                    slotProps={{ primary: { sx: { fontSize: '0.84rem' } } }}
                  />
                </MenuItem>
                <MenuItem
                  onClick={() => {
                    apiRef.current?.exportDataAsJson();
                    setExportAnchor(null);
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 28 }}>
                    <DataObjectIcon fontSize="small" />
                  </ListItemIcon>
                  <ListItemText
                    primary={englishLocale ? 'Download JSON' : '导出 JSON'}
                    slotProps={{ primary: { sx: { fontSize: '0.84rem' } } }}
                  />
                </MenuItem>
                <Divider />
                <MenuItem
                  onClick={() => {
                    setExportAnchor(null);
                    apiRef.current?.exportDataAsPrint();
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 28 }}>
                    <PrintOutlinedIcon fontSize="small" />
                  </ListItemIcon>
                  <ListItemText
                    primary={englishLocale ? 'Print preview' : '打印预览'}
                    slotProps={{ primary: { sx: { fontSize: '0.84rem' } } }}
                  />
                </MenuItem>
              </Menu>
            )}

            <Divider
              orientation="vertical"
              flexItem
              sx={{ mx: 0.25, my: 0.5, borderColor: 'divider' }}
            />

            {!pivotMode && (
              <>
                <Tooltip
                  title={englishLocale ? 'Undo (Ctrl+Z)' : '撤销编辑 (Ctrl+Z)'}
                  enterDelay={350}
                >
                  <span>
                    <IconButton
                      size="small"
                      aria-label={englishLocale ? 'Undo' : '撤销'}
                      disabled={!editHistoryState.canUndo}
                      onClick={() => void apiRef.current?.undo()}
                      sx={{
                        width: 32,
                        height: 32,
                        border: `1px solid ${theme.palette.divider}`,
                        borderRadius: '6px',
                        bgcolor: 'background.paper',
                        color: editHistoryState.canUndo
                          ? 'text.primary'
                          : 'text.disabled',
                      }}
                    >
                      <UndoIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                  </span>
                </Tooltip>
                <Tooltip
                  title={englishLocale ? 'Redo (Ctrl+Y)' : '重做编辑 (Ctrl+Y)'}
                  enterDelay={350}
                >
                  <span>
                    <IconButton
                      size="small"
                      aria-label={englishLocale ? 'Redo' : '重做'}
                      disabled={!editHistoryState.canRedo}
                      onClick={() => void apiRef.current?.redo()}
                      sx={{
                        width: 32,
                        height: 32,
                        border: `1px solid ${theme.palette.divider}`,
                        borderRadius: '6px',
                        bgcolor: 'background.paper',
                        color: editHistoryState.canRedo
                          ? 'text.primary'
                          : 'text.disabled',
                      }}
                    >
                      <RedoIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                  </span>
                </Tooltip>
              </>
            )}

            <Tooltip
              title={englishLocale ? 'Charts panel' : '图表分析面板'}
              enterDelay={350}
            >
              <IconButton
                size="small"
                aria-label={englishLocale ? 'Toggle charts' : '图表分析'}
                aria-pressed={chartsPanelOpen}
                onClick={() => apiRef.current?.toggleChartsPanel()}
                sx={{
                  width: 32,
                  height: 32,
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: '6px',
                  bgcolor: 'background.paper',
                  color: 'text.primary',
                  ...(chartsPanelOpen ? activeHighlightSx : {}),
                }}
              >
                <BarChartIcon sx={{ fontSize: 17 }} />
              </IconButton>
            </Tooltip>

            {pivotMode && (
              <Tooltip
                title={englishLocale ? 'Pivot settings' : '透视维度面板'}
                enterDelay={350}
              >
                <IconButton
                  size="small"
                  aria-label={englishLocale ? 'Pivot settings' : '透视配置'}
                  aria-pressed={sidebarPanel === 'pivot'}
                  onClick={() =>
                    apiRef.current?.setSidebarPanel(
                      sidebarPanel === 'pivot' ? null : 'pivot',
                    )
                  }
                  sx={{
                    width: 32,
                    height: 32,
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: '6px',
                    bgcolor: 'background.paper',
                    color: 'text.primary',
                    ...(sidebarPanel === 'pivot' ? activeHighlightSx : {}),
                  }}
                >
                  <PivotTableChartIcon sx={{ fontSize: 17 }} />
                </IconButton>
              </Tooltip>
            )}

            <Tooltip
              title={englishLocale ? 'Docked sidebar' : '右侧工具侧边栏'}
              enterDelay={350}
            >
              <IconButton
                size="small"
                aria-label={englishLocale ? 'Toggle sidebar' : '侧边栏'}
                aria-pressed={Boolean(sidebarPanel)}
                onClick={() =>
                  apiRef.current?.setSidebarPanel(
                    sidebarPanel ? null : pivotMode ? 'pivot' : 'columns',
                  )
                }
                sx={{
                  width: 32,
                  height: 32,
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: '6px',
                  bgcolor: 'background.paper',
                  color: 'text.primary',
                  ...(sidebarPanel ? activeHighlightSx : {}),
                }}
              >
                <ViewSidebarOutlinedIcon sx={{ fontSize: 17 }} />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>
      );
    },
  );
WorkbenchExternalToolbar.displayName = 'WorkbenchExternalToolbar';
