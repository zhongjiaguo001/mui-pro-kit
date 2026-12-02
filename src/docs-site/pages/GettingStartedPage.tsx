import React, { useState } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import { MUI_ACCENT_PRESETS } from '../../theme';
import { DatePicker } from '../../components/DatePicker';
import { useMessage } from '../../components/Message';
import { useDocsTheme } from '../themeContext';
import { DocPageShell, type TocItem } from '../components/DocPageShell';
import { InstallCommandBar } from '../components/InstallCommandBar';
import { CodeBlock } from '../components/CodeBlock';
import { DocCallout } from '../components/DocCallout';
import { ApiTable, type ApiRow } from '../components/ApiTable';
import type { DocsRouteId } from '../navigation';

interface GettingStartedPageProps {
  onNavigate: (routeId: DocsRouteId) => void;
}

const TOC: TocItem[] = [
  { id: 'gs-install', label: '安装与宿主依赖' },
  { id: 'gs-import', label: '导入方式与子路径' },
  { id: 'gs-theme', label: '零 CSS 引入与主题同步' },
  { id: 'gs-ai', label: 'AI 编程助手集成' },
  { id: 'gs-rules', label: '跨组件核心规范' },
];

const EXPORTS_ROWS: ApiRow[] = [
  {
    name: 'mui-pro-kit',
    description: '统一入口，导出全部组件、Hooks、无头核心引擎与 TypeScript 类型。',
    type: 'ESM + CJS + d.ts',
  },
  {
    name: 'mui-pro-kit/data-grid',
    description: 'DataGridPro、GridActionsCellItem、useGridApiRef、中英文语言包与纯函数引擎。',
    type: 'Subpath Export',
  },
  {
    name: 'mui-pro-kit/date-picker',
    description: 'DatePicker（含 DatePicker.RangePicker）、RangePicker、CalendarPanel 与 dateCore 工具。',
    type: 'Subpath Export',
  },
  {
    name: 'mui-pro-kit/message',
    description: 'message、useMessage、MessageGlobalHost、MessageContainer、MessageNotice、MessageStore。',
    type: 'Subpath Export',
  },
  {
    name: 'mui-pro-kit/nav-menu',
    description: 'NavMenu、NAV_MENU_PALETTES 与 menuCore 树索引/键盘/溢出计算工具。',
    type: 'Subpath Export',
  },
  {
    name: 'mui-pro-kit/splitter',
    description: 'Splitter（含 Splitter.Panel）、SplitterPanel 与 splitterCore 布局/折叠数学引擎。',
    type: 'Subpath Export',
  },
  {
    name: 'mui-pro-kit/select',
    description: 'Select（含 Select.Option / Select.OptGroup）与 selectCore 过滤、分词、虚拟滚动引擎。',
    type: 'Subpath Export',
  },
  {
    name: 'mui-pro-kit/tree',
    description: 'Tree（含 Tree.DirectoryTree）、DirectoryTree 与 treeCore 级联勾选、拖拽重排、虚拟滚动引擎。',
    type: 'Subpath Export',
  },
  {
    name: 'mui-pro-kit/styles.css',
    description: '可选的静态样式文件（不含 Tailwind 与全局 reset；组件默认已自动注入，通常无需手动导入）。',
    type: 'Optional CSS',
  },
];

const MINIMAL_IMPORT_CODE = `// 方式一：统一入口
import { DataGridPro, DatePicker, message, NavMenu, Splitter, Select, Tree } from 'mui-pro-kit';

// 方式二：按组件子路径按需导入（推荐）
import { DataGridPro, useGridApiRef } from 'mui-pro-kit/data-grid';
import { DatePicker, RangePicker, CalendarPanel } from 'mui-pro-kit/date-picker';
import { message, useMessage, MessageGlobalHost } from 'mui-pro-kit/message';
import { NavMenu } from 'mui-pro-kit/nav-menu';
import { Splitter } from 'mui-pro-kit/splitter';
import { Select } from 'mui-pro-kit/select';
import { Tree } from 'mui-pro-kit/tree';`;

const THEME_ROOT_CODE = `import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import { MessageGlobalHost } from 'mui-pro-kit/message';

const theme = createTheme({
  palette: {
    mode: 'light', // 切换为 'dark' 时所有组件自动响应
    primary: { main: '#1976D2' },
  },
});

export function App({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {/* 若需在组件外调用 message.success(...)，挂载一次即可共享主题 */}
      <MessageGlobalHost />
      {children}
    </ThemeProvider>
  );
}`;

export const GettingStartedPage: React.FC<GettingStartedPageProps> = ({
  onNavigate,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { mode, accent, toggleMode, setAccent } = useDocsTheme();
  const [sampleDate, setSampleDate] = useState<Date | null>(() => new Date());
  const [messageApi, contextHolder] = useMessage({ top: 72 });
  const borderColor = isDark ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0';

  return (
    <DocPageShell
      routeId="getting-started"
      title="快速开始"
      description="几分钟内将 mui-pro-kit 接入你的 React + Material UI 项目：安装宿主依赖、按需引入组件、自动共享主题，以及配置 AI 编程助手上下文。"
      toc={TOC}
      onNavigate={onNavigate}
    >
      {contextHolder}

      {/* Section 1: Installation */}
      <Box component="section" id="gs-install" className="docs-anchor-target">
        <Typography component="h2" sx={{ fontSize: '1.25rem', fontWeight: 700, mb: 1.25 }}>
          安装与宿主依赖
        </Typography>
        <Typography
          sx={{
            fontSize: '0.88rem',
            lineHeight: 1.72,
            color: theme.palette.text.secondary,
            maxWidth: '72ch',
            mb: 2,
          }}
        >
          本库将 <code>react</code>（18 / 19）、<code>@mui/material</code>（v7 / v9）、
          <code>@mui/icons-material</code> 与 <code>@emotion/*</code> 声明为{' '}
          <code>peerDependencies</code>，从而与宿主应用共享同一份{' '}
          <code>&lt;ThemeProvider&gt;</code> 实例与 Emotion 样式缓存；
          <code>@tanstack/react-table</code> 会作为直接依赖自动安装。
        </Typography>
        <InstallCommandBar />
      </Box>

      {/* Section 2: Import Paths */}
      <Box component="section" id="gs-import" className="docs-anchor-target">
        <Typography component="h2" sx={{ fontSize: '1.25rem', fontWeight: 700, mb: 1.25 }}>
          导入方式与子路径
        </Typography>
        <Typography
          sx={{
            fontSize: '0.88rem',
            lineHeight: 1.72,
            color: theme.palette.text.secondary,
            maxWidth: '72ch',
            mb: 2,
          }}
        >
          <code>mui-pro-kit</code> 使用 Rslib 以 bundleless 模式同时构建 ESM 与 CJS 产物，天然支持 Tree-Shaking。你可以从根入口导入，或直接按子路径引入单个组件模块：
        </Typography>
        <CodeBlock code={MINIMAL_IMPORT_CODE} language="tsx" />
        <ApiTable
          rows={EXPORTS_ROWS}
          firstColumnLabel="导出路径"
          hideDefaultColumn
        />
      </Box>

      {/* Section 3: Theme Sync */}
      <Box component="section" id="gs-theme" className="docs-anchor-target">
        <Typography component="h2" sx={{ fontSize: '1.25rem', fontWeight: 700, mb: 1.25 }}>
          零 CSS 引入与主题同步
        </Typography>
        <DocCallout severity="tip" title="开箱即用，无需手动 import 任何 CSS 文件">
          <code>DataGridPro</code> 与 <code>DatePicker</code> 会在首次挂载时通过模块级 MUI{' '}
          <code>&lt;GlobalStyles /&gt;</code> 自动注入一次静态热路径 CSS 规则，并在容器根节点以 O(1) 复杂度将{' '}
          <code>useTheme()</code> 映射为 <code>--DataGrid-*</code> / <code>--dp-*</code> CSS 变量，既不产生行/单元格级 Emotion 运行时开销，又能即时跟随宿主明暗模式与主色调切换。
        </DocCallout>

        <Box
          sx={{
            mt: 2.25,
            p: 2.5,
            border: `1px solid ${borderColor}`,
            borderRadius: '10px',
            bgcolor: theme.palette.background.paper,
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
          }}
        >
          <Typography sx={{ fontSize: '0.86rem', fontWeight: 600 }}>
            在线体验 MUI ThemeProvider 实时联动
          </Typography>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <Button
              size="small"
              variant="outlined"
              startIcon={
                mode === 'dark' ? (
                  <LightModeOutlinedIcon sx={{ fontSize: 16 }} />
                ) : (
                  <DarkModeOutlinedIcon sx={{ fontSize: 16 }} />
                )
              }
              onClick={toggleMode}
            >
              当前：{mode === 'dark' ? '暗色模式' : '浅色模式'}（点击切换）
            </Button>
            {MUI_ACCENT_PRESETS.map((preset) => {
              const selected = accent === preset.key;
              return (
                <Button
                  key={preset.key}
                  size="small"
                  variant={selected ? 'contained' : 'outlined'}
                  onClick={() => setAccent(preset.key)}
                  sx={{
                    borderColor: selected ? undefined : borderColor,
                    color: selected ? undefined : theme.palette.text.primary,
                  }}
                >
                  <Box
                    component="span"
                    sx={{
                      width: 10,
                      height: 10,
                      borderRadius: '50%',
                      bgcolor: selected ? '#FFFFFF' : preset.swatch,
                      mr: 0.75,
                    }}
                  />
                  {preset.label}
                </Button>
              );
            })}
          </Stack>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
            <DatePicker
              value={sampleDate}
              onChange={(v) => setSampleDate(Array.isArray(v) ? v[0] ?? null : v)}
            />
            <Button
              size="small"
              variant="contained"
              onClick={() =>
                messageApi.success(
                  `当前已同步主题：${mode === 'dark' ? 'Dark' : 'Light'} · ${
                    MUI_ACCENT_PRESETS.find((p) => p.key === accent)?.label ?? accent
                  }`,
                )
              }
            >
              触发主题同步 Message
            </Button>
          </Stack>
        </Box>

        <Box sx={{ mt: 2 }}>
          <CodeBlock code={THEME_ROOT_CODE} language="tsx" filename="src/App.tsx" />
        </Box>
      </Box>

      {/* Section 4: AI Assistant Integration */}
      <Box component="section" id="gs-ai" className="docs-anchor-target">
        <Typography component="h2" sx={{ fontSize: '1.25rem', fontWeight: 700, mb: 1.25 }}>
          AI 编程助手集成
        </Typography>
        <Typography
          sx={{
            fontSize: '0.88rem',
            lineHeight: 1.72,
            color: theme.palette.text.secondary,
            maxWidth: '72ch',
            mb: 2,
          }}
        >
          npm 包随产物一并发布 <code>llms.txt</code>、<code>docs/*.md</code> 以及 Agent Skill（<code>skills/mui-pro-kit/SKILL.md</code>）。在宿主项目的 <code>AGENTS.md</code>、<code>CLAUDE.md</code> 或 <code>.cursor/rules</code> 中加入以下规则，即可让 AI 编码工具按准确契约生成代码：
        </Typography>
        <CodeBlock
          language="markdown"
          filename="AGENTS.md"
          code={`使用 mui-pro-kit 组件前，请先阅读 node_modules/mui-pro-kit/llms.txt 及对应 node_modules/mui-pro-kit/docs/*.md。`}
        />
      </Box>

      {/* Section 5: Cross-Component Rules */}
      <Box component="section" id="gs-rules" className="docs-anchor-target">
        <Typography component="h2" sx={{ fontSize: '1.25rem', fontWeight: 700, mb: 1.25 }}>
          跨组件核心规范
        </Typography>
        <Box
          component="ol"
          sx={{
            m: 0,
            pl: 2.5,
            display: 'flex',
            flexDirection: 'column',
            gap: 1.25,
          }}
        >
          {[
            {
              lead: 'DataGridPro 行标识与引用稳定性',
              detail:
                '每条数据必须具备唯一的 id 字段（或传入 getRowId），并用 useMemo / useCallback 稳定 columns、dataSource、processRowUpdate 与 getActions 引用。',
            },
            {
              lead: 'DataGridPro 行内编辑持久化',
              detail:
                '仅设置 editable: true 不会自动落库或更新状态，必须同时提供 processRowUpdate（或 dataSource.updateRow）来提交编辑、剪贴板粘贴、拖拽填充与 Undo/Redo。',
            },
            {
              lead: 'DataGridPro 高频单元格渲染性能',
              detail:
                '在包含上百行或虚拟滚动的表格中，renderCell 内部优先使用原生 <span> / <div> 配合行内样式或静态 class，避免在每个单元格内嵌套 MUI <Box sx> 或 <Tooltip>。',
            },
            {
              lead: 'Message 主题继承优先使用 useMessage()',
              detail:
                '在 React 组件内优先使用 const [messageApi, contextHolder] = useMessage()；若需在请求拦截器等组件外调用 message.success(...)，在根节点 <ThemeProvider> 内挂载 <MessageGlobalHost />。',
            },
            {
              lead: 'DatePicker 全程使用原生 Date 对象',
              detail:
                'value、defaultValue、minDate、maxDate 与 presets 均接收标准 JavaScript Date 实例，不依赖 Day.js 或 Moment；多选模式为 Date[]，RangePicker 为 [Date | null, Date | null] | null。',
            },
            {
              lead: 'NavMenu 节点唯一 key 约束',
              detail:
                '所有叶节点（item）与子菜单（submenu）必须具备唯一字符串 key；分组（group）与分割线（divider）的 key 可选。',
            },
          ].map((rule) => (
            <Box
              key={rule.lead}
              component="li"
              sx={{
                fontSize: '0.87rem',
                lineHeight: 1.7,
                color: theme.palette.text.secondary,
                pl: 0.5,
              }}
            >
              <Box
                component="strong"
                sx={{
                  color: theme.palette.text.primary,
                  fontWeight: 600,
                }}
              >
                {rule.lead}：
              </Box>
              {rule.detail}
            </Box>
          ))}
        </Box>

        <Box sx={{ mt: 3 }}>
          <Stack direction="row" spacing={1.25} useFlexGap sx={{ flexWrap: 'wrap' }}>
            {(
              [
                { id: 'data-grid', label: 'DataGridPro 文档' },
                { id: 'date-picker', label: 'DatePicker 文档' },
                { id: 'message', label: 'Message 文档' },
                { id: 'nav-menu', label: 'NavMenu 文档' },
                { id: 'splitter', label: 'Splitter 文档' },
                { id: 'select', label: 'Select 文档' },
              ] as const
            ).map((btn) => (
              <Button
                key={btn.id}
                size="small"
                variant="outlined"
                onClick={() => onNavigate(btn.id)}
                sx={{
                  borderColor,
                  color: theme.palette.text.primary,
                  '&:hover': {
                    borderColor: theme.palette.primary.main,
                    bgcolor: alpha(theme.palette.primary.main, 0.04),
                  },
                }}
              >
                {btn.label}
              </Button>
            ))}
          </Stack>
        </Box>
      </Box>
    </DocPageShell>
  );
};
