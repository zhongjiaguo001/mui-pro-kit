import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Dialog,
  InputAdornment,
  TextField,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import SearchIcon from '@mui/icons-material/Search';
import SubdirectoryArrowLeftIcon from '@mui/icons-material/SubdirectoryArrowLeft';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import WidgetsOutlinedIcon from '@mui/icons-material/WidgetsOutlined';
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined';
import { DOCS_NAV_ITEMS, type DocsRouteId } from '../navigation';

interface SearchEntry {
  routeId: DocsRouteId;
  title: string;
  subtitle: string;
  sectionId?: string;
  category: 'guide' | 'components' | 'playground';
  keywords: string[];
}

const SECTION_SHORTCUTS: SearchEntry[] = [
  {
    routeId: 'data-grid',
    sectionId: 'demo-dg-edit',
    title: 'DataGridPro · 行内编辑与校验',
    subtitle: 'editable + processRowUpdate + Undo/Redo',
    category: 'components',
    keywords: ['edit', 'processRowUpdate', 'validation', 'undo', '行内编辑', '校验'],
  },
  {
    routeId: 'data-grid',
    sectionId: 'demo-dg-detail',
    title: 'DataGridPro · 主从明细与列头筛选',
    subtitle: 'getDetailPanelContent + headerFilters',
    category: 'components',
    keywords: ['master-detail', 'detail', 'headerFilters', '主从', '展开', '列头筛选'],
  },
  {
    routeId: 'data-grid',
    sectionId: 'demo-dg-hierarchy',
    title: 'DataGridPro · 树形数据、行分组与聚合',
    subtitle: 'treeData / rowGroupingModel / aggregationModel',
    category: 'components',
    keywords: ['tree', 'group', 'aggregation', 'sum', '树形', '分组', '聚合'],
  },
  {
    routeId: 'data-grid',
    sectionId: 'demo-dg-external',
    title: 'DataGridPro · 外部工具栏与 apiRef',
    subtitle: 'showToolbar={false} + useGridApiRef 命令控制',
    category: 'components',
    keywords: ['apiRef', 'showToolbar', 'external', 'export', '外部工具栏', '导出'],
  },
  {
    routeId: 'date-picker',
    sectionId: 'demo-dp-range',
    title: 'DatePicker · RangePicker 范围选择',
    subtitle: 'DatePicker.RangePicker + 悬停预览 + 预设区间',
    category: 'components',
    keywords: ['range', 'RangePicker', 'presets', '范围', '区间'],
  },
  {
    routeId: 'date-picker',
    sectionId: 'demo-dp-calendar',
    title: 'DatePicker · CalendarPanel 日历面板',
    subtitle: 'fullscreen 全屏日程与紧凑卡片日历',
    category: 'components',
    keywords: ['calendar', 'CalendarPanel', 'cellRender', '日历'],
  },
  {
    routeId: 'message',
    sectionId: 'demo-msg-key',
    title: 'Message · 通过 key 原地更新状态',
    subtitle: 'Loading -> Success / Error 无闪烁切换',
    category: 'components',
    keywords: ['key', 'loading', 'update', '原地更新', '异步'],
  },
  {
    routeId: 'nav-menu',
    sectionId: 'demo-nm-horizontal',
    title: 'NavMenu · 水平导航与响应式溢出收纳',
    subtitle: 'mode="horizontal" + ResizeObserver 自动折叠',
    category: 'components',
    keywords: ['horizontal', 'overflow', 'responsive', '水平', '溢出'],
  },
];

interface IndexedSearchEntry extends SearchEntry {
  searchHaystack: string;
}

const PRECOMPUTED_SEARCH_ENTRIES: readonly IndexedSearchEntry[] = [
  ...DOCS_NAV_ITEMS.map((item) => ({
    routeId: item.id,
    title: item.title,
    subtitle: item.subtitle ?? item.importPath ?? '',
    category: item.group,
    keywords: item.keywords,
  })),
  ...SECTION_SHORTCUTS,
].map((entry) => ({
  ...entry,
  searchHaystack: [entry.title, entry.subtitle, ...entry.keywords]
    .join(' ')
    .toLowerCase(),
}));

export interface QuickSearchDialogProps {
  open: boolean;
  onClose: () => void;
  onSelect: (routeId: DocsRouteId, sectionId?: string) => void;
}

export const QuickSearchDialog: React.FC<QuickSearchDialogProps> = ({
  open,
  onClose,
  onSelect,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    if (!q) return PRECOMPUTED_SEARCH_ENTRIES.slice(0, 9);
    return PRECOMPUTED_SEARCH_ENTRIES.filter((entry) =>
      entry.searchHaystack.includes(q),
    );
  }, [deferredQuery]);

  const safeActiveIndex =
    filtered.length > 0 ? Math.min(activeIndex, filtered.length - 1) : 0;

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 40);
    return () => window.clearTimeout(timer);
  }, [open]);

  const handleClose = () => {
    setQuery('');
    setActiveIndex(0);
    onClose();
  };

  const handleConfirm = (entry: SearchEntry | undefined) => {
    if (!entry) return;
    onSelect(entry.routeId, entry.sectionId);
    handleClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.length > 0 ? (prev + 1) % filtered.length : 0,
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.length > 0
          ? (prev - 1 + filtered.length) % filtered.length
          : 0,
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      handleConfirm(filtered[safeActiveIndex]);
    }
  };

  const borderColor = isDark ? 'rgba(148, 163, 184, 0.18)' : '#E2E8F0';

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      fullWidth
      maxWidth="sm"
      slotProps={{
        paper: {
          sx: {
            borderRadius: '10px',
            border: `1px solid ${borderColor}`,
            overflow: 'hidden',
            mt: { xs: 4, sm: 10 },
            alignSelf: 'flex-start',
          },
        },
      }}
    >
      <Box
        sx={{
          px: 2,
          py: 1.5,
          borderBottom: `1px solid ${borderColor}`,
        }}
        onKeyDown={handleKeyDown}
      >
        <TextField
          inputRef={inputRef}
          fullWidth
          variant="standard"
          placeholder="搜索组件、场景示例或 API（如 DataGridPro、RangePicker、apiRef）..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(0);
          }}
          slotProps={{
            input: {
              disableUnderline: true,
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon
                    sx={{ fontSize: 20, color: theme.palette.text.secondary }}
                  />
                </InputAdornment>
              ),
              endAdornment: (
                <Box
                  component="kbd"
                  className="font-mono-tabular"
                  sx={{
                    px: 0.75,
                    py: 0.2,
                    borderRadius: '4px',
                    fontSize: '0.7rem',
                    border: `1px solid ${borderColor}`,
                    color: theme.palette.text.secondary,
                  }}
                >
                  ESC
                </Box>
              ),
            },
          }}
        />
      </Box>

      <Box sx={{ maxHeight: 380, overflowY: 'auto', p: 1 }}>
        {filtered.length === 0 ? (
          <Box sx={{ py: 5, textAlign: 'center' }}>
            <Typography
              sx={{ fontSize: '0.88rem', color: theme.palette.text.secondary }}
            >
              未找到与 “{query}” 匹配的文档或示例
            </Typography>
          </Box>
        ) : (
          filtered.map((entry, idx) => {
            const active = idx === safeActiveIndex;
            const IconComp =
              entry.category === 'components'
                ? WidgetsOutlinedIcon
                : entry.category === 'playground'
                  ? ScienceOutlinedIcon
                  : DescriptionOutlinedIcon;

            return (
              <Box
                key={`${entry.routeId}-${entry.sectionId ?? 'root'}`}
                component="button"
                type="button"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => handleConfirm(entry)}
                sx={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 1.5,
                  px: 1.5,
                  py: 1.1,
                  border: 'none',
                  borderRadius: '7px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  fontFamily: 'inherit',
                  bgcolor: active
                    ? alpha(theme.palette.primary.main, isDark ? 0.16 : 0.08)
                    : 'transparent',
                  transition: 'background-color 110ms ease',
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
                  <IconComp
                    sx={{
                      fontSize: 18,
                      flexShrink: 0,
                      color: active
                        ? theme.palette.primary.main
                        : theme.palette.text.secondary,
                    }}
                  />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography
                      sx={{
                        fontSize: '0.86rem',
                        fontWeight: 600,
                        color: active
                          ? theme.palette.primary.main
                          : theme.palette.text.primary,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {entry.title}
                    </Typography>
                    <Typography
                      sx={{
                        fontSize: '0.76rem',
                        color: theme.palette.text.secondary,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {entry.subtitle}
                    </Typography>
                  </Box>
                </Box>
                {active && (
                  <SubdirectoryArrowLeftIcon
                    sx={{
                      fontSize: 15,
                      color: theme.palette.primary.main,
                      flexShrink: 0,
                    }}
                  />
                )}
              </Box>
            );
          })
        )}
      </Box>
    </Dialog>
  );
};
