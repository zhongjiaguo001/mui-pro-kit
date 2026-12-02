import React, { Suspense, useState } from 'react';
import { Box, LinearProgress, Tab, Tabs } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { DocPageShell } from '../components/DocPageShell';
import type { DocsRouteId } from '../navigation';

const DatePickerShowcase = React.lazy(() =>
  import('../../components/DatePickerShowcase').then((m) => ({
    default: m.DatePickerShowcase,
  })),
);
const MessageShowcase = React.lazy(() =>
  import('../../components/MessageShowcase').then((m) => ({
    default: m.MessageShowcase,
  })),
);
const NavMenuShowcase = React.lazy(() =>
  import('../../components/NavMenuShowcase').then((m) => ({
    default: m.NavMenuShowcase,
  })),
);
const SplitterShowcase = React.lazy(() =>
  import('../../components/SplitterShowcase').then((m) => ({
    default: m.SplitterShowcase,
  })),
);
const SelectShowcase = React.lazy(() =>
  import('../../components/SelectShowcase').then((m) => ({
    default: m.SelectShowcase,
  })),
);
const TreeShowcase = React.lazy(() =>
  import('../../components/TreeShowcase').then((m) => ({
    default: m.TreeShowcase,
  })),
);

const TAB_FALLBACK = (
  <Box sx={{ width: '100%', py: 2 }}>
    <LinearProgress sx={{ borderRadius: 1 }} />
  </Box>
);

interface InteractiveLabsPageProps {
  onNavigate: (routeId: DocsRouteId) => void;
}

type LabTab = 'date-picker' | 'message' | 'nav-menu' | 'splitter' | 'select' | 'tree';

export const InteractiveLabsPage: React.FC<InteractiveLabsPageProps> = ({
  onNavigate,
}) => {
  const theme = useTheme();
  const [tab, setTab] = useState<LabTab>('date-picker');

  return (
    <DocPageShell
      routeId="labs"
      title="交互参数实验室"
      description="保留原有的深度参数调试面板，支持实时组合切换 DatePicker / RangePicker / CalendarPanel、Message、NavMenu、Splitter、Select 与 Tree 的全量边界配置、事件日志追踪与独立嵌套主题对比。"
      onNavigate={onNavigate}
      wide
    >
      <Box>
        <Tabs
          value={tab}
          onChange={(_, val) => setTab(val)}
          sx={{ mb: 2.5, borderBottom: `1px solid ${theme.palette.divider}` }}
        >
          <Tab
            value="date-picker"
            label="DatePicker / Calendar 实验室"
            sx={{ textTransform: 'none', fontWeight: 600 }}
          />
          <Tab
            value="message"
            label="Message 全局提示实验室"
            sx={{ textTransform: 'none', fontWeight: 600 }}
          />
          <Tab
            value="nav-menu"
            label="NavMenu 菜单导航实验室"
            sx={{ textTransform: 'none', fontWeight: 600 }}
          />
          <Tab
            value="splitter"
            label="Splitter 分隔面板实验室"
            sx={{ textTransform: 'none', fontWeight: 600 }}
          />
          <Tab
            value="select"
            label="Select 选择器实验室"
            sx={{ textTransform: 'none', fontWeight: 600 }}
          />
          <Tab
            value="tree"
            label="Tree 树形控件实验室"
            sx={{ textTransform: 'none', fontWeight: 600 }}
          />
        </Tabs>

        <Suspense fallback={TAB_FALLBACK}>
          {tab === 'date-picker' && <DatePickerShowcase />}
          {tab === 'message' && <MessageShowcase />}
          {tab === 'nav-menu' && <NavMenuShowcase />}
          {tab === 'splitter' && <SplitterShowcase />}
          {tab === 'select' && <SelectShowcase />}
          {tab === 'tree' && <TreeShowcase />}
        </Suspense>
      </Box>
    </DocPageShell>
  );
};
