import React, { useState } from 'react';
import {
  Box,
  Button,
  FormControlLabel,
  Slider,
  Stack,
  Switch,
  Tab,
  Tabs,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import TuneIcon from '@mui/icons-material/Tune';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import ShoppingBagOutlinedIcon from '@mui/icons-material/ShoppingBagOutlined';
import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import PeopleOutlineIcon from '@mui/icons-material/PeopleOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import MenuOpenIcon from '@mui/icons-material/MenuOpen';
import MenuIcon from '@mui/icons-material/Menu';
import {
  NavMenu,
  type NavMenuItem,
  type NavMenuTheme,
  type NavMenuTriggerSubMenuAction,
} from '../../components/NavMenu';
import { useMessage } from '../../components/Message';
import { DocPageShell, type TocItem } from '../components/DocPageShell';
import { DemoCard } from '../components/DemoCard';
import { ApiTable, type ApiRow } from '../components/ApiTable';
import { DocCallout } from '../components/DocCallout';
import type { DocsRouteId } from '../navigation';

interface NavMenuDocsPageProps {
  onNavigate: (routeId: DocsRouteId) => void;
}

const SIDEBAR_ITEMS: NavMenuItem[] = [
  { key: 'dashboard', label: '工作台概览', icon: <DashboardOutlinedIcon fontSize="small" />, extra: '⌘1' },
  {
    key: 'orders',
    label: '订单与履约',
    icon: <ShoppingBagOutlinedIcon fontSize="small" />,
    children: [
      {
        type: 'group',
        key: 'grp-trade',
        label: '交易中心',
        children: [
          { key: 'orders-all', label: '全部订单', extra: '64' },
          { key: 'orders-pending', label: '待审核单据', extra: '12' },
          { key: 'orders-refund', label: '售后退款（锁定）', disabled: true },
        ],
      },
      { type: 'divider', key: 'div-orders', dashed: true },
      {
        key: 'orders-dispatch',
        label: '履约调度',
        children: [
          { key: 'dispatch-wave', label: '仓配波次计划' },
          { key: 'dispatch-route', label: '承运商路由' },
        ],
      },
    ],
  },
  {
    key: 'analytics',
    label: '经营洞察',
    icon: <InsightsOutlinedIcon fontSize="small" />,
    children: [
      { key: 'analytics-revenue', label: '营收漏斗' },
      { key: 'analytics-cohort', label: '留存分析' },
    ],
  },
  { type: 'divider', key: 'div-bottom' },
  { key: 'settings', label: '系统设置', icon: <SettingsOutlinedIcon fontSize="small" /> },
  { key: 'danger-reset', label: '重置测试环境', icon: <DeleteOutlineIcon fontSize="small" />, danger: true },
];

const HORIZONTAL_ITEMS: NavMenuItem[] = [
  { key: 'h-home', label: '工作台', icon: <DashboardOutlinedIcon fontSize="small" /> },
  {
    key: 'h-orders',
    label: '订单管理',
    icon: <ShoppingBagOutlinedIcon fontSize="small" />,
    children: [
      { key: 'h-orders-all', label: '全部订单' },
      { key: 'h-orders-approve', label: '待审批单据' },
    ],
  },
  { key: 'h-inventory', label: '库存水位', icon: <Inventory2OutlinedIcon fontSize="small" /> },
  { key: 'h-analytics', label: '经营分析', icon: <InsightsOutlinedIcon fontSize="small" /> },
  { key: 'h-team', label: '组织权限', icon: <PeopleOutlineIcon fontSize="small" /> },
  { key: 'h-settings', label: '系统配置', icon: <SettingsOutlinedIcon fontSize="small" /> },
];

const TOC: TocItem[] = [
  { id: 'demo-nm-inline', label: '内嵌侧边栏与折叠导轨' },
  { id: 'demo-nm-horizontal', label: '水平导航与响应式溢出' },
  { id: 'demo-nm-vertical', label: '垂直弹出菜单与触发方式' },
  { id: 'demo-nm-selection', label: '多选与纯命令模式' },
  { id: 'nm-rules', label: '节点结构与注意事项' },
  { id: 'nm-api', label: 'API 参考' },
];

const INLINE_CODE = `import { useState } from 'react';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import ShoppingBagOutlinedIcon from '@mui/icons-material/ShoppingBagOutlined';
import { NavMenu, type NavMenuItem } from 'mui-pro-kit/nav-menu';

const MENU_ITEMS: NavMenuItem[] = [
  { key: 'dashboard', label: '工作台概览', icon: <DashboardOutlinedIcon fontSize="small" /> },
  {
    key: 'orders',
    label: '订单与履约',
    icon: <ShoppingBagOutlinedIcon fontSize="small" />,
    children: [
      { key: 'orders-all', label: '全部订单', extra: '64' },
      { key: 'orders-pending', label: '待审核单据', extra: '12' },
    ],
  },
];

export function CollapsibleSidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState(['orders-all']);

  return (
    <NavMenu
      mode="inline"
      theme="dark"
      accordion
      inlineCollapsed={collapsed}
      items={MENU_ITEMS}
      selectedKeys={selectedKeys}
      defaultOpenKeys={['orders']}
      onSelect={({ selectedKeys: next }) => setSelectedKeys(next)}
    />
  );
}`;

const HORIZONTAL_CODE = `import { NavMenu } from 'mui-pro-kit/nav-menu';

// 水平模式下内置 ResizeObserver：容器变窄时自动将超出菜单项折叠进 ··· 溢出子菜单
<NavMenu
  mode="horizontal"
  theme="light"
  items={HORIZONTAL_ITEMS}
  defaultSelectedKeys={['h-home']}
  onClick={({ key }) => console.log('Navigate:', key)}
/>`;

const VERTICAL_CODE = `import { NavMenu } from 'mui-pro-kit/nav-menu';

<NavMenu
  mode="vertical"
  theme="light"
  triggerSubMenuAction="hover" // 支持 'hover' | 'click'
  subMenuOpenDelay={0.08}      // 单位：秒
  subMenuCloseDelay={0.14}
  items={MENU_ITEMS}
  defaultSelectedKeys={['orders-all']}
/>`;

const SELECTION_CODE = `import { useState } from 'react';
import { NavMenu } from 'mui-pro-kit/nav-menu';

export function MultiOrCommandMenu() {
  const [selected, setSelected] = useState(['h-home', 'h-analytics']);

  return (
    <NavMenu
      mode="inline"
      multiple
      items={HORIZONTAL_ITEMS}
      selectedKeys={selected}
      onSelect={({ selectedKeys }) => setSelected(selectedKeys)}
      onDeselect={({ selectedKeys }) => setSelected(selectedKeys)}
    />
  );
}`;

const NAV_MENU_API: ApiRow[] = [
  { name: 'items', required: true, description: '声明式菜单树节点数组（支持叶节点、子菜单、分组与分割线）。', type: 'NavMenuItem[]', defaultValue: '—' },
  { name: 'mode', description: '导航菜单形态：内嵌侧栏、垂直弹出或水平顶栏。', type: "'inline' | 'vertical' | 'horizontal'", defaultValue: "'inline'" },
  { name: 'theme', description: '内置浅色或深色导航调色板。', type: "'light' | 'dark'", defaultValue: "'light'" },
  { name: 'selectedKeys / defaultSelectedKeys', description: '受控 / 初始选中叶节点 key 数组。', type: 'string[]', defaultValue: '[]' },
  { name: 'openKeys / defaultOpenKeys', description: '受控 / 初始展开子菜单 key 数组。', type: 'string[]', defaultValue: '[]' },
  { name: 'inlineCollapsed', description: 'inline 模式下收起为紧凑图标导轨（自动记忆并恢复展开态）。', type: 'boolean', defaultValue: 'false' },
  { name: 'inlineIndent', description: 'inline 模式下每级子菜单的左侧缩进像素值。', type: 'number', defaultValue: '24' },
  { name: 'accordion', description: 'inline 模式下开启手风琴模式，仅保留当前激活祖先链展开。', type: 'boolean', defaultValue: 'false' },
  { name: 'multiple / selectable', description: '允许同时选中多项 / 是否启用选中态追踪（设为 false 用于纯命令菜单）。', type: 'boolean', defaultValue: 'false / true' },
  { name: 'triggerSubMenuAction', description: '弹出式子菜单的触发方式（horizontal / vertical / inlineCollapsed）。', type: "'hover' | 'click'", defaultValue: "'hover'" },
  { name: 'subMenuOpenDelay / CloseDelay', description: '悬停展开与关闭延时（单位：秒，与 Ant Design 保持一致）。', type: 'number', defaultValue: '0.08 / 0.14' },
  { name: 'overflowedIndicator', description: 'horizontal 响应式溢出折叠按钮的自定义图标。', type: 'ReactNode', defaultValue: '··· 图标' },
  { name: 'onClick / onSelect / onDeselect', description: '菜单项点击与选中态变更回调，包含 key、keyPath 与 selectedKeys。', type: '(info) => void', defaultValue: 'undefined' },
  { name: 'onOpenChange', description: '子菜单展开/收起状态变化回调。', type: '(openKeys: string[]) => void', defaultValue: 'undefined' },
  { name: 'sx / className / style', description: '菜单根容器 MUI sx、自定义类名与内联样式（inline / vertical / horizontal 均生效）。', type: 'SxProps<Theme> / string / CSSProperties', defaultValue: 'undefined' },
];

const ITEM_API: ApiRow[] = [
  { name: 'NavMenuItemLeaf', description: '叶节点菜单项（type?: "item"），必须提供唯一 key，支持 icon、extra、disabled、danger。', type: '{ key, label, icon?, extra?, disabled?, danger?, onClick? }' },
  { name: 'NavMenuSubMenuItem', description: '可展开子菜单（含 children 且非 group），必须提供唯一 key，支持独立 theme 与 popupOffset。', type: '{ key, label, icon?, children, disabled?, theme?, popupOffset? }' },
  { name: 'NavMenuItemGroup', description: '视觉分组标题（type: "group"），key 可选，不计入 keyPath 展开态。', type: "{ type: 'group', label?, children? }" },
  { name: 'NavMenuDividerItem', description: '分割线（type: "divider"），key 可选，支持 dashed 虚线样式。', type: "{ type: 'divider', dashed? }" },
];

const FLAT_HORIZONTAL_ITEMS = HORIZONTAL_ITEMS.filter((i) => !('children' in i));

export const NavMenuDocsPage: React.FC<NavMenuDocsPageProps> = ({
  onNavigate,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const borderColor = isDark ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0';
  const [messageApi, contextHolder] = useMessage({ top: 72 });
  const [apiTab, setApiTab] = useState<'props' | 'items'>('props');

  // Demo 1: Inline
  const [menuTheme, setMenuTheme] = useState<NavMenuTheme>('dark');
  const [collapsed, setCollapsed] = useState(false);
  const [accordion, setAccordion] = useState(true);
  const [inlineSelected, setInlineSelected] = useState<string[]>(['orders-all']);

  // Demo 2: Horizontal responsive overflow
  const [containerWidth, setContainerWidth] = useState<number>(520);
  const [hSelected, setHSelected] = useState<string[]>(['h-home']);

  // Demo 3: Vertical popup
  const [triggerAction, setTriggerAction] =
    useState<NavMenuTriggerSubMenuAction>('hover');

  // Demo 4: Multiple vs Command-only
  const [selectable, setSelectable] = useState(true);
  const [multiKeys, setMultiKeys] = useState<string[]>(['h-home', 'h-analytics']);

  return (
    <DocPageShell
      routeId="nav-menu"
      title="NavMenu 菜单导航"
      description="对齐 Ant Design v5 声明式 items 树结构的 Material UI 导航菜单组件，支持内嵌侧边栏（含手风琴与图标导轨折叠）、垂直弹出菜单与带 ResizeObserver 自动溢出收纳的水平顶部导航。"
      importStatement="import { NavMenu, NAV_MENU_PALETTES } from 'mui-pro-kit/nav-menu';"
      headerAction={
        <Button
          variant="outlined"
          size="small"
          startIcon={<TuneIcon sx={{ fontSize: 16 }} />}
          onClick={() => onNavigate('labs')}
        >
          打开交互参数实验室
        </Button>
      }
      toc={TOC}
      onNavigate={onNavigate}
    >
      {contextHolder}

      {/* Demo 1: Inline Sidebar */}
      <DemoCard
        id="demo-nm-inline"
        title="内嵌侧边栏（Inline）、手风琴与图标折叠导轨"
        description={
          <>
            设置 <code>mode=&quot;inline&quot;</code> 构建后台左侧导航，配合 <code>inlineCollapsed</code> 一键切换为紧凑图标导轨（悬浮展开子菜单并在重新展开时恢复原有 <code>openKeys</code>）；内置 <code>light</code> 与 <code>dark</code> 两套高对比调色板。
          </>
        }
        code={INLINE_CODE}
        previewSurface="subtle"
      >
        <Stack spacing={2}>
          <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <Button
              size="small"
              variant="outlined"
              startIcon={collapsed ? <MenuIcon sx={{ fontSize: 16 }} /> : <MenuOpenIcon sx={{ fontSize: 16 }} />}
              onClick={() => setCollapsed((prev) => !prev)}
            >
              {collapsed ? '展开侧栏' : '折叠为图标导轨'}
            </Button>
            <Button
              size="small"
              variant="outlined"
              onClick={() =>
                setMenuTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
              }
            >
              菜单主题：{menuTheme === 'dark' ? 'Dark' : 'Light'}
            </Button>
            <FormControlLabel
              control={
                <Switch
                  size="small"
                  checked={accordion}
                  onChange={(e) => setAccordion(e.target.checked)}
                />
              }
              label={<Typography sx={{ fontSize: '0.8rem' }}>手风琴模式 (accordion)</Typography>}
            />
          </Stack>

          <Box sx={{ display: 'flex', gap: 2.5, alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <Box
              sx={{
                width: collapsed ? 'auto' : 256,
                borderRadius: '8px',
                border: `1px solid ${borderColor}`,
                overflow: 'hidden',
              }}
            >
              <NavMenu
                mode="inline"
                theme={menuTheme}
                accordion={accordion}
                inlineCollapsed={collapsed}
                items={SIDEBAR_ITEMS}
                selectedKeys={inlineSelected}
                defaultOpenKeys={['orders']}
                onSelect={({ selectedKeys }) => setInlineSelected(selectedKeys)}
                onClick={({ key }) => {
                  if (key === 'danger-reset') {
                    messageApi.warning('触发危险操作菜单项：danger-reset');
                  }
                }}
              />
            </Box>
            <Box sx={{ pt: 0.5 }}>
              <Typography sx={{ fontSize: '0.82rem', color: theme.palette.text.secondary }}>
                当前激活项：
                <Box
                  component="code"
                  className="font-mono-tabular"
                  sx={{ ml: 0.75, fontWeight: 600, color: theme.palette.primary.main }}
                >
                  {inlineSelected.join(', ')}
                </Box>
              </Typography>
            </Box>
          </Box>
        </Stack>
      </DemoCard>

      {/* Demo 2: Horizontal responsive overflow */}
      <DemoCard
        id="demo-nm-horizontal"
        title="水平顶部导航与响应式自动溢出收纳"
        description={
          <>
            <code>mode=&quot;horizontal&quot;</code> 内置 <code>ResizeObserver</code> 测量逻辑：拖动下方宽度滑块缩窄容器，超出的导航项会自动收纳至末尾 <code>···</code> 子菜单中，无需业务侧手写媒体查询断点。
          </>
        }
        code={HORIZONTAL_CODE}
        previewSurface="subtle"
      >
        <Stack spacing={2}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, maxWidth: 420 }}>
            <Typography
              className="font-mono-tabular"
              sx={{ fontSize: '0.8rem', color: theme.palette.text.secondary, whiteSpace: 'nowrap' }}
            >
              容器宽度：{containerWidth}px
            </Typography>
            <Slider
              size="small"
              min={260}
              max={760}
              value={containerWidth}
              onChange={(_, val) => setContainerWidth(Number(val))}
              aria-label="调整水平导航容器宽度"
            />
          </Box>

          <Box
            sx={{
              width: '100%',
              maxWidth: containerWidth,
              border: `1px solid ${borderColor}`,
              borderRadius: '8px',
              bgcolor: theme.palette.background.paper,
              overflow: 'hidden',
              transition: 'max-width 80ms linear',
            }}
          >
            <NavMenu
              mode="horizontal"
              theme={isDark ? 'dark' : 'light'}
              items={HORIZONTAL_ITEMS}
              selectedKeys={hSelected}
              onSelect={({ selectedKeys }) => setHSelected(selectedKeys)}
            />
          </Box>
        </Stack>
      </DemoCard>

      {/* Demo 3: Vertical popup */}
      <DemoCard
        id="demo-nm-vertical"
        title="垂直弹出菜单（Vertical）与触发方式"
        description={
          <>
            设置 <code>mode=&quot;vertical&quot;</code> 时，子菜单通过 MUI <code>Popper</code> 在右侧级联弹出；可通过 <code>triggerSubMenuAction</code> 在悬停（<code>hover</code>）与点击（<code>click</code>）之间切换。
          </>
        }
        code={VERTICAL_CODE}
        previewSurface="subtle"
        extraActions={
          <Stack direction="row" spacing={0.5} sx={{ mr: 0.75 }}>
            {(['hover', 'click'] as const).map((t) => (
              <Button
                key={t}
                size="small"
                variant={triggerAction === t ? 'contained' : 'outlined'}
                onClick={() => setTriggerAction(t)}
                sx={{ minWidth: 0, px: 1.25, py: 0.25, fontSize: '0.74rem' }}
              >
                {t === 'hover' ? '悬停触发' : '点击触发'}
              </Button>
            ))}
          </Stack>
        }
      >
        <Box
          sx={{
            width: 236,
            border: `1px solid ${borderColor}`,
            borderRadius: '8px',
            overflow: 'hidden',
          }}
        >
          <NavMenu
            mode="vertical"
            theme={isDark ? 'dark' : 'light'}
            triggerSubMenuAction={triggerAction}
            items={SIDEBAR_ITEMS}
            defaultSelectedKeys={['dashboard']}
          />
        </Box>
      </DemoCard>

      {/* Demo 4: Multiple & Command-only */}
      <DemoCard
        id="demo-nm-selection"
        title="多选模式与纯命令菜单"
        description={
          <>
            开启 <code>multiple</code> 支持同时高亮多个选中项（如多维度筛选面板）；将 <code>selectable</code> 设为 <code>false</code> 则仅触发 <code>onClick</code> 而不保留选中高亮，适用于快捷操作列表。
          </>
        }
        code={SELECTION_CODE}
        previewSurface="subtle"
      >
        <Stack spacing={2}>
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={selectable}
                onChange={(e) => setSelectable(e.target.checked)}
              />
            }
            label={
              <Typography sx={{ fontSize: '0.82rem' }}>
                {selectable ? '当前：多选高亮模式 (multiple + selectable)' : '当前：纯命令模式 (selectable={false})'}
              </Typography>
            }
          />
          <Box sx={{ display: 'flex', gap: 2.5, alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <Box
              sx={{
                width: 240,
                border: `1px solid ${borderColor}`,
                borderRadius: '8px',
                overflow: 'hidden',
              }}
            >
              <NavMenu
                mode="inline"
                theme={isDark ? 'dark' : 'light'}
                multiple
                selectable={selectable}
                items={FLAT_HORIZONTAL_ITEMS}
                selectedKeys={multiKeys}
                onSelect={({ selectedKeys }) => setMultiKeys(selectedKeys)}
                onDeselect={({ selectedKeys }) => setMultiKeys(selectedKeys)}
                onClick={({ key }) => {
                  if (!selectable) {
                    messageApi.info(`执行快捷命令：${key}`);
                  }
                }}
              />
            </Box>
            {selectable && (
              <Typography sx={{ fontSize: '0.82rem', color: theme.palette.text.secondary, pt: 0.5 }}>
                已选 keys：
                <Box
                  component="code"
                  className="font-mono-tabular"
                  sx={{ ml: 0.5, color: theme.palette.primary.main }}
                >
                  [{multiKeys.join(', ')}]
                </Box>
              </Typography>
            )}
          </Box>
        </Stack>
      </DemoCard>

      {/* Rules */}
      <Box component="section" id="nm-rules" className="docs-anchor-target">
        <Typography component="h2" sx={{ fontSize: '1.25rem', fontWeight: 700, mb: 1.5 }}>
          节点结构与注意事项
        </Typography>
        <DocCallout severity="info" title="延时单位与无头引擎复用">
          遵循 Ant Design 约定，<code>subMenuOpenDelay</code> 与 <code>subMenuCloseDelay</code> 的单位均为<strong>秒</strong>（默认 <code>0.08</code> / <code>0.14</code>）而非毫秒；此外 <code>mui-pro-kit/nav-menu</code> 同时导出 <code>buildMenuTreeIndex</code>、<code>filterMenuItems</code>、<code>computeHorizontalOverflow</code> 等纯函数工具，方便在业务中实现搜索过滤或面包屑联动。
        </DocCallout>
      </Box>

      {/* API Reference */}
      <Box component="section" id="nm-api" className="docs-anchor-target">
        <Typography component="h2" sx={{ fontSize: '1.25rem', fontWeight: 700, mb: 1.25 }}>
          API 参考
        </Typography>
        <Tabs
          value={apiTab}
          onChange={(_, val) => setApiTab(val)}
          sx={{ mb: 1, borderBottom: `1px solid ${theme.palette.divider}` }}
        >
          <Tab value="props" label="NavMenuProps" sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab value="items" label="NavMenuItem 节点联合类型" sx={{ textTransform: 'none', fontWeight: 600 }} />
        </Tabs>

        {apiTab === 'props' && <ApiTable rows={NAV_MENU_API} />}
        {apiTab === 'items' && (
          <ApiTable rows={ITEM_API} firstColumnLabel="类型" hideDefaultColumn />
        )}
      </Box>
    </DocPageShell>
  );
};
