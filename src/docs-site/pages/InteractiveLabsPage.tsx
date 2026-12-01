import React, { useState } from 'react';
import { Box, Tab, Tabs } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { DatePickerShowcase } from '../../components/DatePickerShowcase';
import { MessageShowcase } from '../../components/MessageShowcase';
import { NavMenuShowcase } from '../../components/NavMenuShowcase';
import { DocPageShell } from '../components/DocPageShell';
import type { DocsRouteId } from '../navigation';

interface InteractiveLabsPageProps {
  onNavigate: (routeId: DocsRouteId) => void;
}

type LabTab = 'date-picker' | 'message' | 'nav-menu';

export const InteractiveLabsPage: React.FC<InteractiveLabsPageProps> = ({
  onNavigate,
}) => {
  const theme = useTheme();
  const [tab, setTab] = useState<LabTab>('date-picker');

  return (
    <DocPageShell
      routeId="labs"
      title="交互参数实验室"
      description="保留原有的深度参数调试面板，支持实时组合切换 DatePicker / RangePicker / CalendarPanel、Message 与 NavMenu 的全量边界配置、事件日志追踪与独立嵌套主题对比。"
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
        </Tabs>

        {tab === 'date-picker' && <DatePickerShowcase />}
        {tab === 'message' && <MessageShowcase />}
        {tab === 'nav-menu' && <NavMenuShowcase />}
      </Box>
    </DocPageShell>
  );
};
