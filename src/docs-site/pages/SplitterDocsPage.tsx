import React, { useState } from 'react';
import {
  Box,
  Button,
  FormControlLabel,
  Stack,
  Switch,
  Tab,
  Tabs,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import TuneIcon from '@mui/icons-material/Tune';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import FirstPageRoundedIcon from '@mui/icons-material/FirstPageRounded';
import LastPageRoundedIcon from '@mui/icons-material/LastPageRounded';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import {
  Splitter,
  type SplitterShowCollapsibleIcon,
} from '../../components/Splitter';
import { NavMenu, type NavMenuItem } from '../../components/NavMenu';
import { DocPageShell, type TocItem } from '../components/DocPageShell';
import { DemoCard } from '../components/DemoCard';
import { ApiTable, type ApiRow } from '../components/ApiTable';
import { DocCallout } from '../components/DocCallout';
import type { DocsRouteId } from '../navigation';

interface SplitterDocsPageProps {
  onNavigate: (routeId: DocsRouteId) => void;
}

const TOC: TocItem[] = [
  { id: 'demo-sp-basic', label: '基础水平分割' },
  { id: 'demo-sp-control', label: '受控模式与拖拽开关' },
  { id: 'demo-sp-vertical', label: '垂直分割布局' },
  { id: 'demo-sp-collapsible', label: '可折叠面板与图标显隐' },
  { id: 'demo-sp-nested', label: '多面板嵌套工作台' },
  { id: 'demo-sp-lazy', label: '延迟渲染拖拽 (lazy)' },
  { id: 'demo-sp-custom', label: '固定面板与自定义手柄' },
  { id: 'sp-a11y', label: '键盘无障碍与主题集成' },
  { id: 'sp-api', label: 'API 参考' },
];

const BASIC_CODE = `import { Splitter } from 'mui-pro-kit/splitter';

export function BasicSplitter() {
  return (
    <Splitter style={{ height: 220, border: '1px solid #E2E8F0', borderRadius: 8 }}>
      <Splitter.Panel defaultSize="40%" min="20%" max="70%">
        <div style={{ padding: 16 }}>左侧面板 (默认 40%，最小 20%，最大 70%)</div>
      </Splitter.Panel>
      <Splitter.Panel>
        <div style={{ padding: 16 }}>右侧自适应面板</div>
      </Splitter.Panel>
    </Splitter>
  );
}`;

const CONTROLLED_CODE = `import { useState } from 'react';
import { Button, Stack } from '@mui/material';
import { Splitter } from 'mui-pro-kit/splitter';

export function ControlledSplitter() {
  const [sizes, setSizes] = useState<(number | string)[]>(['35%', '65%']);
  const [resizable, setResizable] = useState(true);

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1}>
        <Button size="small" variant="outlined" onClick={() => setSizes(['30%', '70%'])}>
          30 / 70
        </Button>
        <Button size="small" variant="outlined" onClick={() => setSizes(['50%', '50%'])}>
          50 / 50
        </Button>
      </Stack>
      <Splitter onResize={setSizes} style={{ height: 200 }}>
        <Splitter.Panel size={sizes[0]} resizable={resizable} min="15%">
          左侧受控面板
        </Splitter.Panel>
        <Splitter.Panel size={sizes[1]} resizable={resizable} min="15%">
          右侧受控面板
        </Splitter.Panel>
      </Splitter>
    </Stack>
  );
}`;

const VERTICAL_CODE = `import { Splitter } from 'mui-pro-kit/splitter';

export function VerticalSplitter() {
  return (
    <Splitter layout="vertical" style={{ height: 280 }}>
      <Splitter.Panel defaultSize="45%" min={72}>
        上方主视图
      </Splitter.Panel>
      <Splitter.Panel min={72}>
        下方日志与明细区域
      </Splitter.Panel>
    </Splitter>
  );
}`;

const COLLAPSIBLE_CODE = `import { Splitter } from 'mui-pro-kit/splitter';

export function CollapsibleSplitter() {
  return (
    <Splitter
      style={{ height: 230 }}
      onCollapse={(collapsed, sizes) => {
        console.log('Collapsed state:', collapsed, sizes);
      }}
    >
      <Splitter.Panel
        defaultSize="28%"
        min="15%"
        collapsible={{ start: true, showCollapsibleIcon: 'auto' }}
      >
        导航栏（支持向左折叠）
      </Splitter.Panel>
      <Splitter.Panel
        min="25%"
        collapsible={{ start: true, end: true, showCollapsibleIcon: 'auto' }}
      >
        主内容区（支持双向折叠）
      </Splitter.Panel>
      <Splitter.Panel
        defaultSize="28%"
        min="15%"
        collapsible={{ end: true, showCollapsibleIcon: 'auto' }}
      >
        属性检查器（支持向右折叠）
      </Splitter.Panel>
    </Splitter>
  );
}`;

const NESTED_CODE = `import { Splitter } from 'mui-pro-kit/splitter';
import { NavMenu } from 'mui-pro-kit/nav-menu';

export function IdeWorkspaceLayout() {
  return (
    <Splitter style={{ height: 340 }}>
      <Splitter.Panel defaultSize={220} min={160} max={320} collapsible>
        <NavMenu mode="inline" items={WORKSPACE_ITEMS} />
      </Splitter.Panel>
      <Splitter.Panel min={320}>
        <Splitter layout="vertical">
          <Splitter.Panel defaultSize="64%" min={120}>
            代码 / 预览主画布
          </Splitter.Panel>
          <Splitter.Panel min={88} collapsible={{ end: true }}>
            终端输出与构建日志
          </Splitter.Panel>
        </Splitter>
      </Splitter.Panel>
    </Splitter>
  );
}`;

const LAZY_CODE = `import { Splitter } from 'mui-pro-kit/splitter';

// lazy 模式下拖拽仅移动预览虚线，松手后一次性提交尺寸并触发 onResize
<Splitter lazy onResize={(sizes) => console.log('Committed:', sizes)} style={{ height: 210 }}>
  <Splitter.Panel defaultSize="38%" min="20%" max="75%">
    延迟重排面板 A
  </Splitter.Panel>
  <Splitter.Panel min="20%">
    延迟重排面板 B（适合包含大型图表或复杂表格的场景）
  </Splitter.Panel>
</Splitter>`;

const CUSTOM_CODE = `import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import FirstPageRoundedIcon from '@mui/icons-material/FirstPageRounded';
import LastPageRoundedIcon from '@mui/icons-material/LastPageRounded';
import { Splitter } from 'mui-pro-kit/splitter';

<Splitter
  draggerIcon={<DragIndicatorIcon sx={{ fontSize: 14 }} />}
  collapsibleIcon={{
    start: <FirstPageRoundedIcon sx={{ fontSize: 14 }} />,
    end: <LastPageRoundedIcon sx={{ fontSize: 14 }} />,
  }}
  style={{ height: 200 }}
>
  <Splitter.Panel defaultSize={140} resizable={false}>
    固定 140px 侧栏 (resizable=false)
  </Splitter.Panel>
  <Splitter.Panel defaultSize="42%" min={140} collapsible>
    可调中栏
  </Splitter.Panel>
  <Splitter.Panel min={140} collapsible>
    可调右栏
  </Splitter.Panel>
</Splitter>`;

const SPLITTER_API: ApiRow[] = [
  { name: 'layout', description: '分割方向，支持水平与垂直排列。', type: "'horizontal' | 'vertical'", defaultValue: "'horizontal'" },
  { name: 'orientation', description: 'layout 的别名属性（对齐 Ant Design v6 语义），传入时优先于 layout。', type: "'horizontal' | 'vertical'", defaultValue: 'undefined' },
  { name: 'lazy', description: '延迟渲染模式：拖拽期间仅显示高亮预览分隔线，释放指针后一次性更新面板尺寸。', type: 'boolean', defaultValue: 'false' },
  { name: 'draggerIcon', description: '自定义分隔条中央拖拽手柄图标。', type: 'ReactNode', defaultValue: '内置 MUI 胶囊握柄' },
  { name: 'collapsibleIcon', description: '自定义起始与结束方向快速折叠/展开按钮图标。', type: '{ start?: ReactNode; end?: ReactNode }', defaultValue: 'MUI 方向箭头图标' },
  { name: 'onResizeStart', description: '开始拖拽或键盘调整面板尺寸时触发，参数为当前各面板像素尺寸数组。', type: '(sizes: number[]) => void', defaultValue: 'undefined' },
  { name: 'onResize', description: '面板尺寸变化时触发（lazy 模式下在松手提交时触发）。', type: '(sizes: number[]) => void', defaultValue: 'undefined' },
  { name: 'onResizeEnd', description: '结束拖拽或键盘调整时触发，参数为最终像素尺寸数组。', type: '(sizes: number[]) => void', defaultValue: 'undefined' },
  { name: 'onCollapse', description: '点击折叠/展开按钮或按 Enter 折叠面板时触发，返回各面板折叠布尔状态与最新尺寸。', type: '(collapsed: boolean[], sizes: number[]) => void', defaultValue: 'undefined' },
  { name: 'classNames / styles', description: '语义化插槽类名与行内样式覆盖（root / panel / dragger / draggerIcon / collapseButton）。', type: 'SplitterSemanticClassNames / Styles', defaultValue: 'undefined' },
  { name: 'dir', description: '覆盖文字排版方向（默认自动继承 MUI ThemeProvider 的 theme.direction）。', type: "'ltr' | 'rtl'", defaultValue: 'theme.direction' },
  { name: 'sx', description: 'Material UI 系统样式属性，直接作用于根容器。', type: 'SxProps<Theme>', defaultValue: 'undefined' },
];

const PANEL_API: ApiRow[] = [
  { name: 'defaultSize', description: '初始面板尺寸，支持像素数值（如 240）、像素字符串（"240px"）或百分比字符串（"30%"）。', type: 'number | string', defaultValue: '自动均分剩余空间' },
  { name: 'size', description: '受控面板尺寸，需配合 Splitter 的 onResize 同步更新。', type: 'number | string', defaultValue: 'undefined' },
  { name: 'min', description: '面板允许缩放的最小尺寸（支持 px 与百分比）。', type: 'number | string', defaultValue: '0' },
  { name: 'max', description: '面板允许缩放的最大尺寸（支持 px 与百分比）。', type: 'number | string', defaultValue: '容器总尺寸' },
  { name: 'resizable', description: '是否允许拖拽调整相邻分隔条（相邻两面板均为 true 时分隔条才可拖拽）。', type: 'boolean', defaultValue: 'true' },
  { name: 'collapsible', description: '配置面板快速折叠能力：true 为双向可折叠，或通过对象分别配置 start、end 与 showCollapsibleIcon（"auto" | true | false）。', type: 'boolean | { start?: boolean; end?: boolean; showCollapsibleIcon?: boolean | "auto" }', defaultValue: 'false' },
  { name: 'sx / style / className', description: '直接作用于该面板容器的 MUI sx、行内样式与类名。', type: 'SxProps<Theme> / CSSProperties / string', defaultValue: 'undefined' },
];

const WORKSPACE_MENU: NavMenuItem[] = [
  { key: 'overview', label: '项目概览', icon: <DashboardOutlinedIcon fontSize="small" /> },
  {
    key: 'src',
    label: 'src/components',
    icon: <FolderOutlinedIcon fontSize="small" />,
    children: [
      { key: 'splitter-tsx', label: 'Splitter.tsx', icon: <DescriptionOutlinedIcon fontSize="small" /> },
      { key: 'splitbar-tsx', label: 'SplitBar.tsx', icon: <DescriptionOutlinedIcon fontSize="small" /> },
      { key: 'core-ts', label: 'splitterCore.ts', icon: <DescriptionOutlinedIcon fontSize="small" /> },
    ],
  },
  { key: 'settings', label: '构建配置', icon: <SettingsOutlinedIcon fontSize="small" /> },
];

const WORKSPACE_SNIPPETS: Record<string, { title: string; summary: string; lines: string[] }> = {
  overview: {
    title: 'mui-pro-kit / Splitter 模块概览',
    summary: '采用无头数学引擎 + MUI 原生渲染层分离架构，支持零抖动比例保持与边界约束。',
    lines: [
      'export { Splitter } from "./Splitter";',
      'export { SplitterPanel } from "./SplitterPanel";',
      'export { resolvePanelSizes, computeDragSizes, computeCollapseSizes } from "./core/splitterCore";',
    ],
  },
  'splitter-tsx': {
    title: 'src/components/Splitter/Splitter.tsx',
    summary: '基于 ResizeObserver 动态追踪容器主轴尺寸，受控/非受控模式无缝切换。',
    lines: [
      'const resolved = resolvePanelSizes(',
      '  containerSize, panelMetas, percentagesRef.current',
      ');',
      'setSizes(resolved);',
    ],
  },
  'splitbar-tsx': {
    title: 'src/components/Splitter/SplitBar.tsx',
    summary: '全局 Window Pointer 事件驱动，支持 lazy 预览虚线与 WAI-ARIA 键盘微调。',
    lines: [
      '<Box role="separator" aria-orientation={isHorizontal ? "vertical" : "horizontal"}',
      '  aria-valuenow={valueNowPct} tabIndex={capabilities.resizable ? 0 : -1} />',
    ],
  },
  'core-ts': {
    title: 'src/components/Splitter/core/splitterCore.ts',
    summary: '纯函数核心：水填充边界分配、RTL 方向镜像、折叠尺寸记忆缓存与恢复。',
    lines: [
      'const lowerBoundBefore = Math.max(effectiveMinBefore, pairTotal - effectiveMaxAfter);',
      'const upperBoundBefore = Math.min(effectiveMaxBefore, pairTotal - effectiveMinAfter);',
      'nextBefore = clamp(startBefore + logicalDelta, lowerBoundBefore, upperBoundBefore);',
    ],
  },
  settings: {
    title: 'rslib.config.ts · 子路径打包配置',
    summary: '通过 bundleless ESM + CJS 与完整 .d.ts 产出独立入口 mui-pro-kit/splitter。',
    lines: [
      '"./splitter": {',
      '  "import": { "types": "./dist/esm/components/Splitter/index.d.ts", "default": "./dist/esm/components/Splitter/index.js" }',
      '}',
    ],
  },
};

const PanelFace: React.FC<{
  title: string;
  subtitle?: string;
  sizePx?: number;
  accent?: boolean;
}> = ({ title, subtitle, sizePx, accent }) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  return (
    <Box
      sx={{
        height: '100%',
        width: '100%',
        p: 2.25,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        gap: 0.5,
        bgcolor: accent
          ? alpha(theme.palette.primary.main, isDark ? 0.08 : 0.04)
          : theme.palette.background.paper,
      }}
    >
      <Typography sx={{ fontSize: '0.9rem', fontWeight: 600, color: theme.palette.text.primary }}>
        {title}
      </Typography>
      {subtitle && (
        <Typography sx={{ fontSize: '0.78rem', color: theme.palette.text.secondary }}>
          {subtitle}
        </Typography>
      )}
      {sizePx !== undefined && (
        <Typography
          className="font-mono-tabular"
          sx={{
            mt: 0.25,
            fontSize: '0.76rem',
            color: theme.palette.primary.main,
            fontWeight: 600,
          }}
        >
          {Math.round(sizePx)} px
        </Typography>
      )}
    </Box>
  );
};

export const SplitterDocsPage: React.FC<SplitterDocsPageProps> = ({
  onNavigate,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const borderColor = isDark ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0';
  const [apiTab, setApiTab] = useState<'splitter' | 'panel'>('splitter');

  // Demo 1: Basic
  const [basicKey, setBasicKey] = useState(0);
  const [basicSizes, setBasicSizes] = useState<number[]>([]);

  // Demo 2: Controlled
  const [ctrlSizes, setCtrlSizes] = useState<(number | string)[]>(['35%', '65%']);
  const [ctrlResizable, setCtrlResizable] = useState(true);

  // Demo 3: Vertical
  const [verticalSizes, setVerticalSizes] = useState<number[]>([]);

  // Demo 4: Collapsible
  const [iconMode, setIconMode] = useState<SplitterShowCollapsibleIcon>('auto');
  const [collapseInfo, setCollapseInfo] = useState<string>('尚未触发折叠操作');
  const [collapseSizes, setCollapseSizes] = useState<number[]>([]);

  // Demo 5: Nested IDE workspace
  const [activeFile, setActiveFile] = useState<string>('splitter-tsx');

  // Demo 6: Lazy
  const [lazySizes, setLazySizes] = useState<number[]>([]);
  const [lazyCommits, setLazyCommits] = useState(0);

  const frameSx = {
    border: `1px solid ${borderColor}`,
    borderRadius: '8px',
    overflow: 'hidden',
    bgcolor: theme.palette.background.paper,
  };

  const currentDoc = WORKSPACE_SNIPPETS[activeFile] ?? WORKSPACE_SNIPPETS['splitter-tsx'];

  return (
    <DocPageShell
      routeId="splitter"
      title="Splitter 分隔面板"
      description="参考 Ant Design Splitter 交互与 API 规范，基于 Material UI 生态与无头布局引擎（splitterCore）构建的可拖拽自由切分容器，支持水平/垂直布局、最小最大边界约束、受控尺寸、快速折叠记忆恢复、多级嵌套与 lazy 延迟渲染。"
      importStatement="import { Splitter } from 'mui-pro-kit/splitter';"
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
      {/* Demo 1: Basic */}
      <DemoCard
        id="demo-sp-basic"
        title="基础水平分割与边界约束"
        description={
          <>
            使用 <code>&lt;Splitter&gt;</code> 包裹多个 <code>&lt;Splitter.Panel&gt;</code>，通过 <code>defaultSize</code>、<code>min</code> 与 <code>max</code> 指定像素或百分比约束。拖动中间分隔条或聚焦后使用键盘方向键即可实时调整。
          </>
        }
        code={BASIC_CODE}
        previewSurface="subtle"
        onReset={() => {
          setBasicKey((k) => k + 1);
          setBasicSizes([]);
        }}
      >
        <Stack spacing={1.25}>
          <Box sx={{ ...frameSx, height: 220 }} data-testid="demo-basic-splitter">
            <Splitter
              key={basicKey}
              ariaLabel="基础水平分隔示例"
              onResize={(next) => setBasicSizes(next)}
            >
              <Splitter.Panel defaultSize="40%" min="20%" max="70%">
                <PanelFace
                  title="左侧面板 (First)"
                  subtitle="defaultSize=40% · min=20% · max=70%"
                  sizePx={basicSizes[0]}
                  accent
                />
              </Splitter.Panel>
              <Splitter.Panel>
                <PanelFace
                  title="右侧自适应面板 (Second)"
                  subtitle="自动填充剩余容器宽度"
                  sizePx={basicSizes[1]}
                />
              </Splitter.Panel>
            </Splitter>
          </Box>
          <Typography
            className="font-mono-tabular"
            data-testid="demo-basic-readout"
            sx={{ fontSize: '0.78rem', color: theme.palette.text.secondary }}
          >
            实时像素尺寸：
            {basicSizes.length === 2
              ? `[${Math.round(basicSizes[0])}px, ${Math.round(basicSizes[1])}px]`
              : '拖拽分隔条查看实时回调数据'}
          </Typography>
        </Stack>
      </DemoCard>

      {/* Demo 2: Controlled */}
      <DemoCard
        id="demo-sp-control"
        title="受控尺寸模式与拖拽开关"
        description={
          <>
            通过 <code>size</code> + <code>onResize</code> 将面板尺寸交由外部状态控制，方便实现一键布局预设或持久化记忆；结合 <code>resizable</code> 可动态锁定拖拽。
          </>
        }
        code={CONTROLLED_CODE}
        previewSurface="subtle"
        onReset={() => {
          setCtrlSizes(['35%', '65%']);
          setCtrlResizable(true);
        }}
      >
        <Stack spacing={1.5}>
          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            sx={{ alignItems: 'center', flexWrap: 'wrap' }}
          >
            <Button
              size="small"
              variant="outlined"
              onClick={() => setCtrlSizes(['30%', '70%'])}
            >
              预设 30% / 70%
            </Button>
            <Button
              size="small"
              variant="outlined"
              onClick={() => setCtrlSizes(['50%', '50%'])}
            >
              预设 50% / 50%
            </Button>
            <Button
              size="small"
              variant="outlined"
              onClick={() => setCtrlSizes(['70%', '30%'])}
            >
              预设 70% / 30%
            </Button>
            <FormControlLabel
              sx={{ ml: 0.5 }}
              control={
                <Switch
                  size="small"
                  checked={ctrlResizable}
                  onChange={(e) => setCtrlResizable(e.target.checked)}
                />
              }
              label={
                <Typography sx={{ fontSize: '0.8rem' }}>
                  允许拖拽 (resizable)
                </Typography>
              }
            />
          </Stack>

          <Box sx={{ ...frameSx, height: 200 }} data-testid="demo-controlled-splitter">
            <Splitter
              ariaLabel="受控模式分隔示例"
              onResize={(next) => setCtrlSizes(next)}
            >
              <Splitter.Panel
                size={ctrlSizes[0]}
                resizable={ctrlResizable}
                min="15%"
              >
                <PanelFace
                  title="受控左栏"
                  subtitle={`size = ${typeof ctrlSizes[0] === 'number' ? `${Math.round(ctrlSizes[0])}px` : ctrlSizes[0]}`}
                  accent
                />
              </Splitter.Panel>
              <Splitter.Panel
                size={ctrlSizes[1]}
                resizable={ctrlResizable}
                min="15%"
              >
                <PanelFace
                  title="受控右栏"
                  subtitle={`size = ${typeof ctrlSizes[1] === 'number' ? `${Math.round(ctrlSizes[1])}px` : ctrlSizes[1]}`}
                />
              </Splitter.Panel>
            </Splitter>
          </Box>
        </Stack>
      </DemoCard>

      {/* Demo 3: Vertical */}
      <DemoCard
        id="demo-sp-vertical"
        title="垂直分割布局"
        description={
          <>
            设置 <code>layout=&quot;vertical&quot;</code>（或 <code>orientation=&quot;vertical&quot;</code>）即可上下切分容器，适用于主列表 + 底部详情抽屉或控制台布局。
          </>
        }
        code={VERTICAL_CODE}
        previewSurface="subtle"
      >
        <Box sx={{ ...frameSx, height: 270 }} data-testid="demo-vertical-splitter">
          <Splitter
            layout="vertical"
            ariaLabel="垂直分隔示例"
            onResize={(next) => setVerticalSizes(next)}
          >
            <Splitter.Panel defaultSize="45%" min={72}>
              <PanelFace
                title="上方主视图 (Top)"
                subtitle="min=72px"
                sizePx={verticalSizes[0]}
                accent
              />
            </Splitter.Panel>
            <Splitter.Panel min={72}>
              <PanelFace
                title="下方附属视图 (Bottom)"
                subtitle="min=72px"
                sizePx={verticalSizes[1]}
              />
            </Splitter.Panel>
          </Splitter>
        </Box>
      </DemoCard>

      {/* Demo 4: Collapsible */}
      <DemoCard
        id="demo-sp-collapsible"
        title="可折叠面板与折叠图标显隐策略"
        description={
          <>
            为面板设置 <code>collapsible</code>（支持布尔值或 <code>{'{ start, end, showCollapsibleIcon }'}</code>）即可在分隔条上展示快速折叠/展开按钮，折叠时自动缓存原尺寸并在再次点击展开时精确恢复。
          </>
        }
        code={COLLAPSIBLE_CODE}
        previewSurface="subtle"
        extraActions={
          <ToggleButtonGroup
            size="small"
            exclusive
            value={iconMode}
            onChange={(_, val) => {
              if (val !== null) setIconMode(val);
            }}
            aria-label="切换折叠图标显示模式"
            sx={{ mr: 0.75 }}
          >
            <ToggleButton value="auto" sx={{ px: 1.1, py: 0.25, fontSize: '0.73rem', textTransform: 'none' }}>
              auto
            </ToggleButton>
            <ToggleButton value={true} sx={{ px: 1.1, py: 0.25, fontSize: '0.73rem', textTransform: 'none' }}>
              常显 (true)
            </ToggleButton>
            <ToggleButton value={false} sx={{ px: 1.1, py: 0.25, fontSize: '0.73rem', textTransform: 'none' }}>
              隐藏 (false)
            </ToggleButton>
          </ToggleButtonGroup>
        }
      >
        <Stack spacing={1.25}>
          <Box sx={{ ...frameSx, height: 230 }} data-testid="demo-collapsible-splitter">
            <Splitter
              ariaLabel="可折叠三栏分隔示例"
              onResize={(next) => setCollapseSizes(next)}
              onCollapse={(collapsed, sizes) => {
                setCollapseSizes(sizes);
                const labels = collapsed
                  .map((c, idx) => `面板${idx + 1}:${c ? '已折叠' : `${Math.round(sizes[idx])}px`}`)
                  .join(' · ');
                setCollapseInfo(labels);
              }}
            >
              <Splitter.Panel
                defaultSize="28%"
                min="15%"
                collapsible={{ start: true, showCollapsibleIcon: iconMode }}
              >
                <PanelFace
                  title="左侧导航栏"
                  subtitle="collapsible.start = true"
                  sizePx={collapseSizes[0]}
                  accent
                />
              </Splitter.Panel>
              <Splitter.Panel
                min="25%"
                collapsible={{ start: true, end: true, showCollapsibleIcon: iconMode }}
              >
                <PanelFace
                  title="主工作区"
                  subtitle="支持向左或向右折叠"
                  sizePx={collapseSizes[1]}
                />
              </Splitter.Panel>
              <Splitter.Panel
                defaultSize="28%"
                min="15%"
                collapsible={{ end: true, showCollapsibleIcon: iconMode }}
              >
                <PanelFace
                  title="右侧检查器"
                  subtitle="collapsible.end = true"
                  sizePx={collapseSizes[2]}
                  accent
                />
              </Splitter.Panel>
            </Splitter>
          </Box>
          <Typography
            className="font-mono-tabular"
            data-testid="demo-collapsible-status"
            sx={{ fontSize: '0.78rem', color: theme.palette.text.secondary }}
          >
            onCollapse 状态：{collapseInfo}
          </Typography>
        </Stack>
      </DemoCard>

      {/* Demo 5: Complex Nested IDE Workbench */}
      <DemoCard
        id="demo-sp-nested"
        title="多面板组合与嵌套工作台"
        description={
          <>
            在 <code>&lt;Splitter.Panel&gt;</code> 内直接嵌套另一个垂直方向的 <code>&lt;Splitter&gt;</code>，并结合 <code>NavMenu</code> 轻松构建 IDE 风格的资源管理器 + 编辑区 + 底部日志终端。
          </>
        }
        code={NESTED_CODE}
        previewSurface="subtle"
      >
        <Box sx={{ ...frameSx, height: 340 }} data-testid="demo-nested-splitter">
          <Splitter ariaLabel="嵌套工作台分隔容器">
            <Splitter.Panel
              defaultSize={220}
              min={156}
              max={320}
              collapsible={{ start: true, showCollapsibleIcon: true }}
              sx={{
                bgcolor: isDark ? '#121821' : '#F8FAFC',
              }}
            >
              <NavMenu
                mode="inline"
                theme={isDark ? 'dark' : 'light'}
                items={WORKSPACE_MENU}
                selectedKeys={[activeFile]}
                defaultOpenKeys={['src']}
                onSelect={({ selectedKeys }) => {
                  if (selectedKeys[0]) setActiveFile(selectedKeys[0]);
                }}
              />
            </Splitter.Panel>

            <Splitter.Panel min={280}>
              <Splitter layout="vertical" ariaLabel="编辑区与终端垂直分隔">
                <Splitter.Panel defaultSize="64%" min={110}>
                  <Box sx={{ p: 2.25, height: '100%', display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                    <Typography sx={{ fontSize: '0.9rem', fontWeight: 700, color: theme.palette.text.primary }}>
                      {currentDoc.title}
                    </Typography>
                    <Typography sx={{ fontSize: '0.8rem', color: theme.palette.text.secondary, lineHeight: 1.6 }}>
                      {currentDoc.summary}
                    </Typography>
                    <Box
                      component="pre"
                      className="font-mono-tabular"
                      sx={{
                        m: 0,
                        mt: 0.5,
                        p: 1.5,
                        borderRadius: '6px',
                        border: `1px solid ${borderColor}`,
                        bgcolor: isDark ? '#0D1117' : '#F8FAFC',
                        fontSize: '0.75rem',
                        lineHeight: 1.6,
                        overflowX: 'auto',
                        color: theme.palette.text.primary,
                      }}
                    >
                      {currentDoc.lines.join('\n')}
                    </Box>
                  </Box>
                </Splitter.Panel>
                <Splitter.Panel
                  min={84}
                  collapsible={{ end: true, showCollapsibleIcon: 'auto' }}
                  sx={{ bgcolor: isDark ? '#0D1117' : '#F8FAFC' }}
                >
                  <Box sx={{ p: 1.75 }}>
                    <Typography
                      sx={{
                        fontSize: '0.76rem',
                        fontWeight: 600,
                        color: theme.palette.text.secondary,
                        mb: 0.75,
                      }}
                    >
                      构建终端输出（可拖拽分隔条或向下折叠）
                    </Typography>
                    <Typography
                      className="font-mono-tabular"
                      sx={{ fontSize: '0.74rem', lineHeight: 1.65, color: theme.palette.text.secondary }}
                    >
                      [rslib] built mui-pro-kit/splitter (ESM + CJS + d.ts) · 0 warnings
                      <br />
                      [node:test] splitterCore.test.ts — 9 passed, 0 failed
                    </Typography>
                  </Box>
                </Splitter.Panel>
              </Splitter>
            </Splitter.Panel>
          </Splitter>
        </Box>
      </DemoCard>

      {/* Demo 6: Lazy Mode */}
      <DemoCard
        id="demo-sp-lazy"
        title="延迟渲染模式（Lazy）"
        description={
          <>
            开启 <code>lazy</code> 后，拖拽期间面板不会频繁触发重排，仅移动受 <code>min</code>/<code>max</code> 约束的高亮预览线；松手后才提交最终尺寸并触发 <code>onResize</code>，显著降低重型数据表格或图表容器的渲染开销。
          </>
        }
        code={LAZY_CODE}
        previewSurface="subtle"
      >
        <Stack spacing={1.25}>
          <Box sx={{ ...frameSx, height: 210 }} data-testid="demo-lazy-splitter">
            <Splitter
              lazy
              ariaLabel="延迟渲染分隔示例"
              onResize={(next) => {
                setLazySizes(next);
                setLazyCommits((c) => c + 1);
              }}
            >
              <Splitter.Panel defaultSize="38%" min="20%" max="75%">
                <PanelFace
                  title="左侧重型视图"
                  subtitle="拖拽过程中保持尺寸不变，松手提交"
                  sizePx={lazySizes[0]}
                  accent
                />
              </Splitter.Panel>
              <Splitter.Panel min="20%">
                <PanelFace
                  title="右侧分析画布"
                  subtitle="观察下方 onResize 提交次数"
                  sizePx={lazySizes[1]}
                />
              </Splitter.Panel>
            </Splitter>
          </Box>
          <Typography
            className="font-mono-tabular"
            data-testid="demo-lazy-commits"
            sx={{ fontSize: '0.78rem', color: theme.palette.text.secondary }}
          >
            onResize 提交次数：{lazyCommits}
            {lazySizes.length === 2
              ? ` · 当前尺寸 [${Math.round(lazySizes[0])}px, ${Math.round(lazySizes[1])}px]`
              : ''}
          </Typography>
        </Stack>
      </DemoCard>

      {/* Demo 7: Non-resizable & Custom Handle */}
      <DemoCard
        id="demo-sp-custom"
        title="固定不可调面板与自定义手柄图标"
        description={
          <>
            将某个面板的 <code>resizable</code> 设为 <code>false</code> 会锁定其相邻分隔条；同时可通过 <code>draggerIcon</code> 与 <code>collapsibleIcon</code> 替换默认 MUI 图标。
          </>
        }
        code={CUSTOM_CODE}
        previewSurface="subtle"
      >
        <Box sx={{ ...frameSx, height: 200 }} data-testid="demo-custom-splitter">
          <Splitter
            ariaLabel="自定义图标与固定面板示例"
            draggerIcon={<DragIndicatorIcon sx={{ fontSize: 15 }} />}
            collapsibleIcon={{
              start: <FirstPageRoundedIcon sx={{ fontSize: 14 }} />,
              end: <LastPageRoundedIcon sx={{ fontSize: 14 }} />,
            }}
          >
            <Splitter.Panel defaultSize={150} resizable={false}>
              <PanelFace
                title="固定导轨"
                subtitle="150px · resizable=false"
              />
            </Splitter.Panel>
            <Splitter.Panel
              defaultSize="42%"
              min={120}
              collapsible={{ start: true, end: true, showCollapsibleIcon: true }}
            >
              <PanelFace
                title="可调中栏"
                subtitle="右侧分隔条带自定义手柄"
                accent
              />
            </Splitter.Panel>
            <Splitter.Panel
              min={120}
              collapsible={{ end: true, showCollapsibleIcon: true }}
            >
              <PanelFace
                title="可调右栏"
                subtitle="支持自定义折叠图标"
              />
            </Splitter.Panel>
          </Splitter>
        </Box>
      </DemoCard>

      {/* Accessibility & Architecture Notes */}
      <Box component="section" id="sp-a11y" className="docs-anchor-target">
        <Typography component="h2" sx={{ fontSize: '1.25rem', fontWeight: 700, mb: 1.5 }}>
          键盘无障碍与主题集成
        </Typography>
        <DocCallout severity="info" title="WAI-ARIA Window Splitter 键盘支持与 MUI 主题联动">
          每条可拖拽分隔栏均实现了 <code>role=&quot;separator&quot;</code> 与 <code>aria-orientation</code> / <code>aria-valuenow</code>：使用 <strong>Tab</strong> 聚焦分隔条后，按方向键每次微调 <code>16px</code>，按住 <strong>Shift + 方向键</strong> 快速步进 <code>64px</code>，按 <strong>Home / End</strong> 直达最小或最大边界，按 <strong>Enter</strong> 快捷触发折叠。色彩与焦点高亮完全跟随 <code>ThemeProvider</code> 的明暗模式及主色调。
        </DocCallout>
      </Box>

      {/* API Reference */}
      <Box component="section" id="sp-api" className="docs-anchor-target">
        <Typography component="h2" sx={{ fontSize: '1.25rem', fontWeight: 700, mb: 1.25 }}>
          API 参考
        </Typography>
        <Tabs
          value={apiTab}
          onChange={(_, val) => setApiTab(val)}
          sx={{ mb: 1, borderBottom: `1px solid ${theme.palette.divider}` }}
        >
          <Tab value="splitter" label="Splitter" sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab value="panel" label="Splitter.Panel" sx={{ textTransform: 'none', fontWeight: 600 }} />
        </Tabs>

        {apiTab === 'splitter' && <ApiTable rows={SPLITTER_API} />}
        {apiTab === 'panel' && <ApiTable rows={PANEL_API} />}
      </Box>
    </DocPageShell>
  );
};
