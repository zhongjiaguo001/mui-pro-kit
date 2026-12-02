import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, Divider, Stack, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import PlayArrowOutlinedIcon from '@mui/icons-material/PlayArrowOutlined';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import ShoppingBagOutlinedIcon from '@mui/icons-material/ShoppingBagOutlined';
import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutlined';
import { DataGridPro, type GridColDef } from '../../components/DataGridPro';
import { DatePicker, type DateRangeValue } from '../../components/DatePicker';
import { useMessage } from '../../components/Message';
import { NavMenu, type NavMenuItem } from '../../components/NavMenu';
import { Splitter } from '../../components/Splitter';
import { Select } from '../../components/Select';
import { Tree, type TreeDataNode, type TreeKey } from '../../components/Tree';
import { InstallCommandBar } from '../components/InstallCommandBar';
import { CodeBlock } from '../components/CodeBlock';
import type { DocsRouteId } from '../navigation';

interface HomePageProps {
  onNavigate: (routeId: DocsRouteId) => void;
}

type StudioTab =
  | 'data-grid'
  | 'date-picker'
  | 'message'
  | 'nav-menu'
  | 'splitter'
  | 'select'
  | 'tree';

type PreviewOrderRow = {
  id: string;
  orderNo: string;
  customer: string;
  amount: number;
  status: 'settled' | 'processing' | 'pending';
};

const PREVIEW_INITIAL_ROWS: PreviewOrderRow[] = [
  { id: '1', orderNo: 'SO-2041', customer: '星河智造科技', amount: 186000, status: 'settled' },
  { id: '2', orderNo: 'SO-2042', customer: '博雅半导体', amount: 428500, status: 'processing' },
  { id: '3', orderNo: 'SO-2043', customer: '云帆精密制造', amount: 94200, status: 'pending' },
  { id: '4', orderNo: 'SO-2044', customer: '启明工业软件', amount: 315000, status: 'settled' },
];

const PREVIEW_MENU_ITEMS: NavMenuItem[] = [
  { key: 'dashboard', label: '工作台概览', icon: <DashboardOutlinedIcon fontSize="small" /> },
  {
    key: 'orders',
    label: '订单与履约',
    icon: <ShoppingBagOutlinedIcon fontSize="small" />,
    children: [
      { key: 'orders-all', label: '全部订单', extra: '64' },
      { key: 'orders-pending', label: '待审核单据', extra: '8' },
    ],
  },
  { key: 'analytics', label: '经营洞察', icon: <InsightsOutlinedIcon fontSize="small" /> },
  { type: 'divider' },
  { key: 'settings', label: '系统设置', icon: <SettingsOutlinedIcon fontSize="small" /> },
];

const PREVIEW_TREE_DATA: TreeDataNode[] = [
  {
    key: 'platform',
    title: '平台基础设施',
    children: [
      { key: 'sso', title: '单点登录网关 (SSO)' },
      { key: 'rbac', title: 'RBAC 权限中心' },
      { key: 'audit', title: '操作审计日志' },
    ],
  },
  {
    key: 'orders-domain',
    title: '订单与履约域',
    children: [
      { key: 'order-core', title: '订单状态机' },
      { key: 'settlement', title: '资金对账引擎' },
    ],
  },
];

const CATALOG_ROWS: {
  id: DocsRouteId;
  name: string;
  zhName: string;
  importPath: string;
  summary: string;
  highlights: string[];
}[] = [
  {
    id: 'data-grid',
    name: 'DataGridPro',
    zhName: '企业级数据表格',
    importPath: 'mui-pro-kit/data-grid',
    summary:
      '基于 TanStack Table v9 与 Material UI 构建，对齐 MUI X DataGrid Pro / Premium 交互范式。',
    highlights: [
      '多列排序 / 复合筛选 / 列头筛选',
      '行内编辑校验 / Undo-Redo / 剪贴板粘贴填充',
      '列固定阴影 / 主从明细 / 树形分组聚合 / 透视图表',
      '虚拟滚动 / 服务端数据源 / CSV·XLSX·打印导出',
    ],
  },
  {
    id: 'date-picker',
    name: 'DatePicker',
    zhName: '日期、范围与日历套件',
    importPath: 'mui-pro-kit/date-picker',
    summary:
      '对齐 Ant Design v5 API，全程使用原生 JavaScript Date，包含 DatePicker、RangePicker 与 CalendarPanel。',
    highlights: [
      'Date / Week / Month / Quarter / Year 五种粒度',
      '时间列选择、二次确认与懒计算快捷预设',
      '多选标签模式、自定义禁用规则与 cellRender',
      '零 Day.js 依赖，O(1) 同步 MUI 浅色/暗色主题',
    ],
  },
  {
    id: 'message',
    name: 'Message',
    zhName: '全局轻量反馈提示',
    importPath: 'mui-pro-kit/message',
    summary:
      '基于 useSyncExternalStore 与 MUI Portal 实现，同时提供 useMessage Hook 与静态 message.* 命令式调用。',
    highlights: [
      'info / success / warning / error / loading 五态',
      '同 key 原地更新，支持 PromiseLike 链式 await',
      'maxCount 队列淘汰、悬停暂停倒计时与局部容器挂载',
      '通过 useMessage 或 MessageGlobalHost 完整继承主题',
    ],
  },
  {
    id: 'nav-menu',
    name: 'NavMenu',
    zhName: '多形态菜单导航',
    importPath: 'mui-pro-kit/nav-menu',
    summary:
      '声明式 items 树结构与纯函数 menuCore 引擎分离，覆盖侧边栏、垂直弹出与响应式顶部导航栏。',
    highlights: [
      'inline / vertical / horizontal 三种导航形态',
      'inlineCollapsed 图标导轨与 accordion 手风琴展开',
      '水平模式 ResizeObserver 自动溢出收纳为 ··· 菜单',
      '内置 light / dark 调色板与键盘方向键导航',
    ],
  },
  {
    id: 'splitter',
    name: 'Splitter',
    zhName: '可拖拽分隔面板',
    importPath: 'mui-pro-kit/splitter',
    summary:
      '参考 Ant Design Splitter 规范构建，基于 Material UI 生态与无头 splitterCore 布局引擎，支持嵌套工作台与延迟拖拽。',
    highlights: [
      'horizontal / vertical 布局与多级自由嵌套',
      'min / max 像素与百分比约束 + 受控尺寸模式',
      '面板快速折叠/展开记忆缓存与自定义手柄图标',
      'lazy 预览虚线拖拽与 WAI-ARIA 键盘方向键微调',
    ],
  },
  {
    id: 'select',
    name: 'Select',
    zhName: '多功能选择器',
    importPath: 'mui-pro-kit/select',
    summary:
      '参考 Ant Design v5 / v6 Select 规范打造，基于 Material UI 弹层生态与无头 selectCore 引擎，支持搜索、多选、标签分词与万级虚拟滚动。',
    highlights: [
      '单选 / multiple 多选 / tags 自动分词自由标签',
      '内联搜索过滤、自定义 filterSort 与远程异步检索',
      'maxCount 限流计数、响应式 +N 折叠与 popupRender',
      '万级选项窗口化虚拟滚动与完整键盘/无障碍导航',
    ],
  },
  {
    id: 'tree',
    name: 'Tree',
    zhName: '树形控件与目录树',
    importPath: 'mui-pro-kit/tree',
    summary:
      '对齐 Ant Design Tree 与 Tree.DirectoryTree 能力，采用原生 Material UI 视觉语言与静态 styled 引擎，零行级运行时样式开销。',
    highlights: [
      '级联复选框（含半选态）与 checkStrictly 独立勾选',
      '异步懒加载 loadData、关键字高亮与 showLine 引导线',
      '拖拽排序重排（防循环拖放）与 Tree.DirectoryTree 目录树',
      '万级节点窗口化虚拟滚动与 WAI-ARIA 键盘无障碍导航',
    ],
  },
];

const PREVIEW_DATE_PRESETS = [
  { label: '今天', value: () => new Date() },
  {
    label: '三天后',
    value: () => new Date(Date.now() + 3 * 86_400_000),
  },
];

const PREVIEW_RANGE_PRESETS = [
  {
    label: '近 7 天',
    value: (): [Date, Date] => [
      new Date(Date.now() - 6 * 86_400_000),
      new Date(),
    ],
  },
  {
    label: '近 30 天',
    value: (): [Date, Date] => [
      new Date(Date.now() - 29 * 86_400_000),
      new Date(),
    ],
  },
];

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const borderColor = isDark ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0';

  const [studioTab, setStudioTab] = useState<StudioTab>('data-grid');
  const [previewRows, setPreviewRows] = useState<PreviewOrderRow[]>(PREVIEW_INITIAL_ROWS);
  const [previewDate, setPreviewDate] = useState<Date | null>(() => new Date());
  const [previewRange, setPreviewRange] = useState<DateRangeValue | null>(() => [
    new Date(),
    new Date(Date.now() + 6 * 86_400_000),
  ]);
  const [previewMenuKeys, setPreviewMenuKeys] = useState<string[]>(['orders-all']);
  const [previewSelectRegion, setPreviewSelectRegion] = useState<string | undefined>('shanghai');
  const [previewSelectTags, setPreviewSelectTags] = useState<string[]>(['React', 'Material UI']);
  const [previewTreeChecked, setPreviewTreeChecked] = useState<TreeKey[]>(['sso', 'rbac']);
  const [messageApi, contextHolder] = useMessage({ maxCount: 3, top: 72 });
  const demoTimerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (demoTimerRef.current !== null) {
        window.clearTimeout(demoTimerRef.current);
        demoTimerRef.current = null;
      }
    },
    [],
  );

  const handlePreviewRowUpdate = useCallback((nextRow: PreviewOrderRow) => {
    setPreviewRows((prev) =>
      prev.map((row) => (row.id === nextRow.id ? nextRow : row)),
    );
    return nextRow;
  }, []);

  const previewColumns = useMemo<GridColDef<PreviewOrderRow>[]>(
    () => [
      { field: 'orderNo', headerName: '订单号', width: 108 },
      { field: 'customer', headerName: '客户名称', flex: 1, minWidth: 136, editable: true },
      {
        field: 'amount',
        headerName: '金额',
        type: 'number',
        width: 118,
        editable: true,
        valueFormatter: (v) => `¥${Number(v ?? 0).toLocaleString('zh-CN')}`,
      },
      {
        field: 'status',
        headerName: '状态',
        type: 'singleSelect',
        width: 100,
        editable: true,
        valueOptions: [
          { value: 'settled', label: '已结算' },
          { value: 'processing', label: '履行中' },
          { value: 'pending', label: '待审核' },
        ],
      },
    ],
    [],
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 5, md: 7 } }}>
      {contextHolder}

      {/* Hero Opening: Left narrative & install + Right Live Interactive Specimen */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) minmax(0, 1.18fr)' },
          gap: { xs: 3.5, lg: 5 },
          alignItems: 'center',
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.25, minWidth: 0 }}>
          <Typography
            component="h1"
            sx={{
              fontSize: { xs: '2rem', sm: '2.55rem' },
              fontWeight: 700,
              letterSpacing: '-0.03em',
              lineHeight: 1.16,
              color: theme.palette.text.primary,
            }}
          >
            面向 Material UI 的企业级 React 组件套件
          </Typography>

          <Typography
            sx={{
              fontSize: '0.98rem',
              lineHeight: 1.75,
              color: theme.palette.text.secondary,
              maxWidth: '58ch',
            }}
          >
            <Box
              component="code"
              className="font-mono-tabular"
              sx={{
                fontSize: '0.9rem',
                fontWeight: 600,
                color: theme.palette.text.primary,
              }}
            >
              mui-pro-kit
            </Box>{' '}
            基于 Material UI（v7 / v9）与 TanStack Table v9 构建，提供{' '}
            <strong>DataGridPro</strong>、<strong>DatePicker</strong>、
            <strong>Message</strong>、<strong>NavMenu</strong>、
            <strong>Splitter</strong>、<strong>Select</strong> 与{' '}
            <strong>Tree</strong>
            。开箱即用、无需手动引入 CSS，并自动联动宿主项目的 MUI 主题与暗色模式。
          </Typography>

          <Stack direction="row" spacing={1.25} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <Button
              variant="contained"
              size="medium"
              endIcon={<ArrowForwardIcon sx={{ fontSize: 17 }} />}
              onClick={() => onNavigate('getting-started')}
              sx={{ px: 2.5, py: 1, fontWeight: 600 }}
            >
              快速开始
            </Button>
            <Button
              variant="outlined"
              size="medium"
              onClick={() => onNavigate('data-grid')}
              sx={{
                px: 2.25,
                py: 1,
                borderColor,
                color: theme.palette.text.primary,
                '&:hover': {
                  borderColor: theme.palette.primary.main,
                },
              }}
            >
              浏览组件文档
            </Button>
            <Button
              variant="text"
              size="medium"
              startIcon={<PlayArrowOutlinedIcon sx={{ fontSize: 18 }} />}
              onClick={() => onNavigate('workbench')}
              sx={{ px: 1.75, py: 1 }}
            >
              企业订单演练场
            </Button>
          </Stack>

          <Box sx={{ mt: 0.5, maxWidth: 560 }}>
            <InstallCommandBar />
          </Box>
        </Box>

        {/* Live Interactive Preview Specimen (syncs with top bar Light/Dark + Accent) */}
        <Box
          sx={{
            minWidth: 0,
            border: `1px solid ${borderColor}`,
            borderRadius: '12px',
            bgcolor: theme.palette.background.paper,
            overflow: 'visible',
          }}
        >
          <Box
            sx={{
              px: 1.75,
              py: 1.15,
              borderBottom: `1px solid ${borderColor}`,
              bgcolor: isDark ? '#141B24' : '#F8FAFC',
              borderTopLeftRadius: '11px',
              borderTopRightRadius: '11px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1,
              flexWrap: { xs: 'wrap', xl: 'nowrap' },
            }}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 0.25,
                flexWrap: 'nowrap',
                overflowX: 'auto',
                minWidth: 0,
                scrollbarWidth: 'none',
                '&::-webkit-scrollbar': { display: 'none' },
              }}
            >
              {(
                [
                  { key: 'data-grid', label: 'DataGridPro' },
                  { key: 'date-picker', label: 'DatePicker' },
                  { key: 'message', label: 'Message' },
                  { key: 'nav-menu', label: 'NavMenu' },
                  { key: 'splitter', label: 'Splitter' },
                  { key: 'select', label: 'Select' },
                  { key: 'tree', label: 'Tree' },
                ] as const
              ).map((tab) => {
                const active = studioTab === tab.key;
                return (
                  <Box
                    key={tab.key}
                    component="button"
                    type="button"
                    onClick={() => setStudioTab(tab.key)}
                    sx={{
                      px: 0.85,
                      py: 0.5,
                      borderRadius: '6px',
                      border: 'none',
                      cursor: 'pointer',
                      fontFamily: "'JetBrains Mono', ui-monospace, monospace",
                      fontSize: '0.72rem',
                      fontWeight: active ? 600 : 500,
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                      color: active
                        ? theme.palette.primary.main
                        : theme.palette.text.secondary,
                      bgcolor: active
                        ? alpha(theme.palette.primary.main, isDark ? 0.18 : 0.1)
                        : 'transparent',
                      transition: 'background-color 130ms ease, color 130ms ease',
                      '&:hover': {
                        color: active
                          ? theme.palette.primary.main
                          : theme.palette.text.primary,
                      },
                    }}
                  >
                    {tab.label}
                  </Box>
                );
              })}
            </Box>

            <Button
              size="small"
              endIcon={<ArrowForwardIcon sx={{ fontSize: 14 }} />}
              onClick={() => onNavigate(studioTab)}
              sx={{
                fontSize: '0.74rem',
                py: 0.35,
                px: 0.9,
                flexShrink: 0,
                whiteSpace: 'nowrap',
              }}
            >
              查看完整文档
            </Button>
          </Box>

          <Box sx={{ p: 2.25, minHeight: 330 }}>
            {studioTab === 'data-grid' && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                <Typography
                  sx={{ fontSize: '0.79rem', color: theme.palette.text.secondary }}
                >
                  双击「客户名称」「金额」或「状态」单元格可直接行内编辑，点击列头可排序。
                </Typography>
                <DataGridPro<PreviewOrderRow>
                  rows={previewRows}
                  columns={previewColumns}
                  height={272}
                  showToolbar={false}
                  hideFooter
                  density="compact"
                  checkboxSelection
                  processRowUpdate={handlePreviewRowUpdate}
                />
              </Box>
            )}

            {studioTab === 'date-picker' && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.25, py: 1 }}>
                <Typography
                  sx={{ fontSize: '0.82rem', color: theme.palette.text.secondary }}
                >
                  点击右上角主题色圆点或浅色/暗色开关，日期面板与焦点边框会立即联动同步：
                </Typography>
                <Box>
                  <Typography
                    sx={{ fontSize: '0.78rem', fontWeight: 600, mb: 0.75 }}
                  >
                    单日期 + 快捷预设
                  </Typography>
                  <DatePicker
                    value={previewDate}
                    presets={PREVIEW_DATE_PRESETS}
                    onChange={(next) =>
                      setPreviewDate(Array.isArray(next) ? next[0] ?? null : next)
                    }
                  />
                </Box>
                <Box>
                  <Typography
                    sx={{ fontSize: '0.78rem', fontWeight: 600, mb: 0.75 }}
                  >
                    范围选择（DatePicker.RangePicker）
                  </Typography>
                  <DatePicker.RangePicker
                    value={previewRange}
                    presets={PREVIEW_RANGE_PRESETS}
                    onChange={(next) => setPreviewRange(next)}
                  />
                </Box>
              </Box>
            )}

            {studioTab === 'message' && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.25, py: 1 }}>
                <Typography
                  sx={{ fontSize: '0.82rem', color: theme.palette.text.secondary }}
                >
                  点击按钮触发真实全局提示（使用 <code className="font-mono-tabular">useMessage()</code> 自动继承当前主题）：
                </Typography>
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<InfoOutlinedIcon sx={{ fontSize: 16 }} />}
                    onClick={() => messageApi.info('这是一条同步当前 MUI 主题的常规提示')}
                  >
                    Info
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    color="success"
                    startIcon={<CheckCircleOutlineIcon sx={{ fontSize: 16 }} />}
                    onClick={() => messageApi.success('订单状态已更新并写入台账')}
                  >
                    Success
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    color="warning"
                    startIcon={<WarningAmberOutlinedIcon sx={{ fontSize: 16 }} />}
                    onClick={() => messageApi.warning('有 2 条审批单即将超出时效')}
                  >
                    Warning
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    color="error"
                    startIcon={<ErrorOutlineIcon sx={{ fontSize: 16 }} />}
                    onClick={() => messageApi.error('保存失败：金额不能为负数')}
                  >
                    Error
                  </Button>
                </Stack>
                <Divider sx={{ borderColor }} />
                <Box>
                  <Button
                    size="small"
                    variant="contained"
                    onClick={() => {
                      const key = 'home-async-demo';
                      messageApi.open({
                        key,
                        type: 'loading',
                        content: '正在同步远程结算单...',
                        duration: 0,
                      });
                      if (demoTimerRef.current !== null) {
                        window.clearTimeout(demoTimerRef.current);
                      }
                      demoTimerRef.current = window.setTimeout(() => {
                        demoTimerRef.current = null;
                        messageApi.open({
                          key,
                          type: 'success',
                          content: '同步完成，共更新 12 条结算记录',
                          duration: 2.5,
                        });
                      }, 1100);
                    }}
                  >
                    演示 Loading → Success 原地更新
                  </Button>
                </Box>
              </Box>
            )}

            {studioTab === 'nav-menu' && (
              <Box
                sx={{
                  display: 'flex',
                  flexDirection: { xs: 'column', sm: 'row' },
                  gap: 2,
                  alignItems: 'flex-start',
                }}
              >
                <Box
                  sx={{
                    width: { xs: '100%', sm: 244 },
                    border: `1px solid ${borderColor}`,
                    borderRadius: '8px',
                    overflow: 'hidden',
                    flexShrink: 0,
                  }}
                >
                  <NavMenu
                    mode="inline"
                    theme={isDark ? 'dark' : 'light'}
                    items={PREVIEW_MENU_ITEMS}
                    selectedKeys={previewMenuKeys}
                    defaultOpenKeys={['orders']}
                    onSelect={({ selectedKeys }) => setPreviewMenuKeys(selectedKeys)}
                  />
                </Box>
                <Box sx={{ flex: 1, minWidth: 0, pt: 0.5 }}>
                  <Typography
                    sx={{ fontSize: '0.84rem', fontWeight: 600, mb: 0.75 }}
                  >
                    当前选中 Key
                  </Typography>
                  <Box
                    component="code"
                    className="font-mono-tabular"
                    sx={{
                      display: 'inline-block',
                      px: 1.25,
                      py: 0.5,
                      borderRadius: '6px',
                      fontSize: '0.8rem',
                      color: theme.palette.primary.main,
                      bgcolor: alpha(theme.palette.primary.main, isDark ? 0.14 : 0.08),
                    }}
                  >
                    {previewMenuKeys.join(', ') || '(none)'}
                  </Box>
                  <Typography
                    sx={{
                      mt: 1.5,
                      fontSize: '0.81rem',
                      lineHeight: 1.65,
                      color: theme.palette.text.secondary,
                    }}
                  >
                    支持展开/折叠子菜单、分组、分割线、徽标 extra、禁用项、危险项以及水平模式响应式溢出收纳。
                  </Typography>
                </Box>
              </Box>
            )}

            {studioTab === 'splitter' && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                <Typography
                  sx={{ fontSize: '0.79rem', color: theme.palette.text.secondary }}
                >
                  拖动分隔条自由调整左右及上下比例，或点击分隔条上的折叠箭头收起与恢复面板：
                </Typography>
                <Box
                  sx={{
                    height: 268,
                    border: `1px solid ${borderColor}`,
                    borderRadius: '8px',
                    overflow: 'hidden',
                  }}
                >
                  <Splitter ariaLabel="首页 Splitter 交互预览">
                    <Splitter.Panel
                      defaultSize="36%"
                      min="22%"
                      max="60%"
                      collapsible={{ start: true, showCollapsibleIcon: true }}
                    >
                      <Box
                        sx={{
                          height: '100%',
                          p: 2,
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'center',
                          alignItems: 'center',
                          textAlign: 'center',
                          bgcolor: alpha(theme.palette.primary.main, isDark ? 0.09 : 0.045),
                        }}
                      >
                        <Typography sx={{ fontSize: '0.86rem', fontWeight: 700 }}>
                          左侧导航面板
                        </Typography>
                        <Typography sx={{ fontSize: '0.75rem', color: theme.palette.text.secondary, mt: 0.4 }}>
                          支持拖拽与一键折叠
                        </Typography>
                      </Box>
                    </Splitter.Panel>
                    <Splitter.Panel min="35%">
                      <Splitter layout="vertical" ariaLabel="首页垂直嵌套预览">
                        <Splitter.Panel defaultSize="58%" min={76}>
                          <Box
                            sx={{
                              height: '100%',
                              p: 2,
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'center',
                              alignItems: 'center',
                              textAlign: 'center',
                            }}
                          >
                            <Typography sx={{ fontSize: '0.86rem', fontWeight: 700 }}>
                              主工作区画布
                            </Typography>
                            <Typography sx={{ fontSize: '0.75rem', color: theme.palette.text.secondary, mt: 0.4 }}>
                              自动嵌套垂直 Splitter
                            </Typography>
                          </Box>
                        </Splitter.Panel>
                        <Splitter.Panel
                          min={64}
                          collapsible={{ end: true, showCollapsibleIcon: 'auto' }}
                        >
                          <Box
                            sx={{
                              height: '100%',
                              p: 1.75,
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'center',
                              alignItems: 'center',
                              textAlign: 'center',
                              bgcolor: isDark ? '#141B24' : '#F8FAFC',
                            }}
                          >
                            <Typography sx={{ fontSize: '0.82rem', fontWeight: 600 }}>
                              底部详情 / 控制台
                            </Typography>
                          </Box>
                        </Splitter.Panel>
                      </Splitter>
                    </Splitter.Panel>
                  </Splitter>
                </Box>
              </Box>
            )}

            {studioTab === 'select' && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.25, py: 1 }}>
                <Typography
                  sx={{ fontSize: '0.82rem', color: theme.palette.text.secondary }}
                >
                  原生 MUI 弹层与主题联动，支持内联搜索、多选计数限流与自动分词标签：
                </Typography>
                <Box>
                  <Typography sx={{ fontSize: '0.78rem', fontWeight: 600, mb: 0.75 }}>
                    可搜索单选（showSearch + allowClear）
                  </Typography>
                  <Select
                    data-testid="home-preview-select-single"
                    showSearch
                    allowClear
                    value={previewSelectRegion}
                    onChange={(v) => setPreviewSelectRegion(v as string | undefined)}
                    options={[
                      { value: 'shanghai', label: '上海数据中心' },
                      { value: 'beijing', label: '北京主集群' },
                      { value: 'shenzhen', label: '深圳边缘节点' },
                      { value: 'singapore', label: '新加坡亚太节点' },
                    ]}
                    sx={{ width: '100%', maxWidth: 320 }}
                  />
                </Box>
                <Box>
                  <Typography sx={{ fontSize: '0.78rem', fontWeight: 600, mb: 0.75 }}>
                    自由标签与自动分词（mode="tags" + maxCount=4）
                  </Typography>
                  <Select
                    data-testid="home-preview-select-tags"
                    mode="tags"
                    allowClear
                    maxCount={4}
                    tokenSeparators={[',', ' ']}
                    value={previewSelectTags}
                    onChange={(v) => setPreviewSelectTags((v as string[]) ?? [])}
                    options={[
                      { value: 'React', label: 'React' },
                      { value: 'Material UI', label: 'Material UI' },
                      { value: 'TypeScript', label: 'TypeScript' },
                      { value: 'DataGrid', label: 'DataGrid' },
                    ]}
                    sx={{ width: '100%', maxWidth: 420 }}
                  />
                </Box>
              </Box>
            )}

            {studioTab === 'tree' && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, py: 0.5 }}>
                <Typography
                  sx={{ fontSize: '0.82rem', color: theme.palette.text.secondary }}
                >
                  原生 Material UI 视觉语言，支持复选框级联半选、拖拽排序、异步懒加载与万级虚拟滚动：
                </Typography>
                <Box
                  sx={{
                    p: 1.25,
                    borderRadius: '8px',
                    border: `1px solid ${borderColor}`,
                    bgcolor: isDark ? alpha('#FFFFFF', 0.02) : alpha('#0F172A', 0.015),
                  }}
                >
                  <Tree
                    aria-label="首页树组件预览"
                    checkable
                    blockNode
                    defaultExpandAll
                    treeData={PREVIEW_TREE_DATA}
                    checkedKeys={previewTreeChecked}
                    onCheck={(keys) =>
                      setPreviewTreeChecked(Array.isArray(keys) ? keys : keys.checked)
                    }
                  />
                </Box>
                <Typography
                  className="font-mono-tabular"
                  sx={{ fontSize: '0.75rem', color: theme.palette.text.secondary }}
                >
                  已勾选 ({previewTreeChecked.length}): {previewTreeChecked.join(', ') || '无'}
                </Typography>
              </Box>
            )}
          </Box>
        </Box>
      </Box>

      {/* Structured Component Directory */}
      <Box component="section">
        <Box
          sx={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 1.5,
            mb: 2.25,
          }}
        >
          <Typography
            component="h2"
            sx={{
              fontSize: '1.35rem',
              fontWeight: 700,
              letterSpacing: '-0.02em',
              color: theme.palette.text.primary,
            }}
          >
            组件目录
          </Typography>
          <Typography
            sx={{ fontSize: '0.85rem', color: theme.palette.text.secondary }}
          >
            支持统一入口或子路径按需导入，每个组件页均包含分场景可交互示例与完整 API 说明
          </Typography>
        </Box>

        <Box
          sx={{
            border: `1px solid ${borderColor}`,
            borderRadius: '10px',
            bgcolor: theme.palette.background.paper,
            overflow: 'hidden',
          }}
        >
          {CATALOG_ROWS.map((item, idx) => (
            <Box
              key={item.id}
              sx={{
                p: { xs: 2, sm: 2.75 },
                borderBottom:
                  idx < CATALOG_ROWS.length - 1 ? `1px solid ${borderColor}` : 'none',
                display: 'grid',
                gridTemplateColumns: {
                  xs: '1fr',
                  md: '220px minmax(0, 1fr) auto',
                },
                gap: { xs: 1.5, md: 3 },
                alignItems: 'start',
                transition: 'background-color 140ms ease',
                '&:hover': {
                  bgcolor: isDark
                    ? 'rgba(255, 255, 255, 0.018)'
                    : 'rgba(15, 23, 42, 0.015)',
                },
              }}
            >
              <Box>
                <Typography
                  sx={{
                    fontSize: '1.05rem',
                    fontWeight: 700,
                    color: theme.palette.text.primary,
                  }}
                >
                  {item.name}
                </Typography>
                <Typography
                  sx={{
                    fontSize: '0.8rem',
                    color: theme.palette.text.secondary,
                    mt: 0.25,
                  }}
                >
                  {item.zhName}
                </Typography>
                <Box
                  component="code"
                  className="font-mono-tabular"
                  sx={{
                    display: 'inline-block',
                    mt: 1,
                    px: 0.85,
                    py: 0.25,
                    borderRadius: '5px',
                    fontSize: '0.73rem',
                    color: theme.palette.primary.main,
                    bgcolor: alpha(theme.palette.primary.main, isDark ? 0.14 : 0.08),
                  }}
                >
                  {item.importPath}
                </Box>
              </Box>

              <Box>
                <Typography
                  sx={{
                    fontSize: '0.875rem',
                    lineHeight: 1.65,
                    color: theme.palette.text.primary,
                  }}
                >
                  {item.summary}
                </Typography>
                <Box
                  component="ul"
                  sx={{
                    m: 0,
                    mt: 1.25,
                    pl: 2.25,
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                    columnGap: 2.5,
                    rowGap: 0.5,
                  }}
                >
                  {item.highlights.map((hl) => (
                    <Typography
                      key={hl}
                      component="li"
                      sx={{
                        fontSize: '0.8rem',
                        color: theme.palette.text.secondary,
                        lineHeight: 1.55,
                      }}
                    >
                      {hl}
                    </Typography>
                  ))}
                </Box>
              </Box>

              <Box sx={{ alignSelf: { xs: 'start', md: 'center' } }}>
                <Button
                  size="small"
                  variant="outlined"
                  endIcon={<ArrowForwardIcon sx={{ fontSize: 15 }} />}
                  onClick={() => onNavigate(item.id)}
                  sx={{
                    borderColor,
                    color: theme.palette.text.primary,
                    '&:hover': {
                      borderColor: theme.palette.primary.main,
                      color: theme.palette.primary.main,
                    },
                  }}
                >
                  文档与示例
                </Button>
              </Box>
            </Box>
          ))}
        </Box>
      </Box>

      {/* Engineering Architecture & AI-Ready Strip */}
      <Box
        component="section"
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) minmax(0, 1fr)' },
          gap: 3,
        }}
      >
        <Box
          sx={{
            p: 3,
            border: `1px solid ${borderColor}`,
            borderRadius: '10px',
            bgcolor: theme.palette.background.paper,
            display: 'flex',
            flexDirection: 'column',
            gap: 1.5,
          }}
        >
          <Typography
            component="h2"
            sx={{ fontSize: '1.1rem', fontWeight: 700, color: theme.palette.text.primary }}
          >
            零手动 CSS 与原生主题同步
          </Typography>
          <Typography
            sx={{
              fontSize: '0.86rem',
              lineHeight: 1.7,
              color: theme.palette.text.secondary,
            }}
          >
            组件库通过 <strong>Rslib</strong> 以 bundleless 模式同时产出 ESM 与 CJS 及完整 TypeScript 声明文件；
            React、MUI 与 Emotion 均声明为 <code>peerDependencies</code>，共享宿主应用的{' '}
            <code>&lt;ThemeProvider&gt;</code> 与 Emotion 缓存。高频单元格热路径样式通过模块级{' '}
            <code>&lt;GlobalStyles /&gt;</code> 自动注入一次，零行/单元格级 Emotion 运行时开销。
          </Typography>
          <Box sx={{ mt: 'auto', pt: 0.5 }}>
            <Button
              size="small"
              endIcon={<ArrowForwardIcon sx={{ fontSize: 15 }} />}
              onClick={() => onNavigate('architecture')}
            >
              查看源码架构对照
            </Button>
          </Box>
        </Box>

        <Box
          sx={{
            p: 3,
            border: `1px solid ${borderColor}`,
            borderRadius: '10px',
            bgcolor: theme.palette.background.paper,
            display: 'flex',
            flexDirection: 'column',
            gap: 1.5,
          }}
        >
          <Typography
            component="h2"
            sx={{ fontSize: '1.1rem', fontWeight: 700, color: theme.palette.text.primary }}
          >
            随包发布 AI 编程文档与 Skill
          </Typography>
          <Typography
            sx={{
              fontSize: '0.86rem',
              lineHeight: 1.7,
              color: theme.palette.text.secondary,
            }}
          >
            npm 包内置 <code>llms.txt</code>、<code>docs/*.md</code> 与{' '}
            <code>skills/mui-pro-kit/SKILL.md</code>。在业务项目的规则文件中加入一行指引，即可让 AI 编码助手准确掌握组件约束与 API：
          </Typography>
          <CodeBlock
            language="markdown"
            compact
            code={`使用 mui-pro-kit 组件前，请先阅读 node_modules/mui-pro-kit/llms.txt 及对应 node_modules/mui-pro-kit/docs/*.md。`}
          />
        </Box>
      </Box>
    </Box>
  );
};
