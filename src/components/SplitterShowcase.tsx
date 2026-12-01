import React, { useState } from 'react';
import {
  Box,
  Button,
  Divider,
  FormControlLabel,
  Slider,
  Stack,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import {
  Splitter,
  type SplitterLayout,
  type SplitterShowCollapsibleIcon,
} from './Splitter';

interface LogEntry {
  id: number;
  time: string;
  event: string;
  detail: string;
}

const formatNow = () => {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
};

export const SplitterShowcase: React.FC = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const borderColor = isDark ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0';

  const [layout, setLayout] = useState<SplitterLayout>('horizontal');
  const [lazy, setLazy] = useState(false);
  const [collapsible, setCollapsible] = useState(true);
  const [iconMode, setIconMode] = useState<SplitterShowCollapsibleIcon>('auto');
  const [minPct, setMinPct] = useState<number>(12);
  const [panelCount, setPanelCount] = useState<number>(3);
  const [resetSeed, setResetSeed] = useState<number>(0);
  const [currentSizes, setCurrentSizes] = useState<number[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);

  const pushLog = (event: string, detail: string) => {
    setLogs((prev) => [
      { id: Date.now() + Math.random(), time: formatNow(), event, detail },
      ...prev.slice(0, 19),
    ]);
  };

  const formatSizes = (sizes: number[]) =>
    `[${sizes.map((s) => `${Math.round(s)}px`).join(', ')}]`;

  const panelIndices = Array.from({ length: panelCount }, (_, idx) => idx);

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', xl: '320px minmax(0, 1fr)' },
        gap: 2.5,
        alignItems: 'start',
      }}
    >
      {/* Left: Parameter Controls */}
      <Box
        sx={{
          p: 2.25,
          border: `1px solid ${borderColor}`,
          borderRadius: '10px',
          bgcolor: theme.palette.background.paper,
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography sx={{ fontSize: '0.92rem', fontWeight: 700 }}>
            参数调试面板
          </Typography>
          <Button
            size="small"
            startIcon={<RestartAltIcon sx={{ fontSize: 15 }} />}
            onClick={() => {
              setLayout('horizontal');
              setLazy(false);
              setCollapsible(true);
              setIconMode('auto');
              setMinPct(12);
              setPanelCount(3);
              setResetSeed((s) => s + 1);
              setCurrentSizes([]);
              setLogs([]);
            }}
          >
            重置
          </Button>
        </Box>

        <Box>
          <Typography sx={{ fontSize: '0.78rem', fontWeight: 600, mb: 0.75, color: theme.palette.text.secondary }}>
            分割方向 (layout)
          </Typography>
          <ToggleButtonGroup
            fullWidth
            size="small"
            exclusive
            value={layout}
            onChange={(_, val) => {
              if (val) setLayout(val);
            }}
          >
            <ToggleButton value="horizontal" sx={{ textTransform: 'none', fontSize: '0.78rem' }}>
              水平 (horizontal)
            </ToggleButton>
            <ToggleButton value="vertical" sx={{ textTransform: 'none', fontSize: '0.78rem' }}>
              垂直 (vertical)
            </ToggleButton>
          </ToggleButtonGroup>
        </Box>

        <Box>
          <Typography sx={{ fontSize: '0.78rem', fontWeight: 600, mb: 0.75, color: theme.palette.text.secondary }}>
            折叠图标显示模式 (showCollapsibleIcon)
          </Typography>
          <ToggleButtonGroup
            fullWidth
            size="small"
            exclusive
            disabled={!collapsible}
            value={iconMode}
            onChange={(_, val) => {
              if (val !== null) setIconMode(val);
            }}
          >
            <ToggleButton value="auto" sx={{ textTransform: 'none', fontSize: '0.76rem' }}>
              auto
            </ToggleButton>
            <ToggleButton value={true} sx={{ textTransform: 'none', fontSize: '0.76rem' }}>
              true
            </ToggleButton>
            <ToggleButton value={false} sx={{ textTransform: 'none', fontSize: '0.76rem' }}>
              false
            </ToggleButton>
          </ToggleButtonGroup>
        </Box>

        <Stack spacing={0.5}>
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={lazy}
                onChange={(e) => setLazy(e.target.checked)}
              />
            }
            label={<Typography sx={{ fontSize: '0.82rem' }}>延迟渲染拖拽 (lazy)</Typography>}
          />
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={collapsible}
                onChange={(e) => setCollapsible(e.target.checked)}
              />
            }
            label={<Typography sx={{ fontSize: '0.82rem' }}>允许折叠面板 (collapsible)</Typography>}
          />
        </Stack>

        <Box>
          <Typography
            className="font-mono-tabular"
            sx={{ fontSize: '0.78rem', fontWeight: 600, color: theme.palette.text.secondary }}
          >
            面板最小占比 (min): {minPct}%
          </Typography>
          <Slider
            size="small"
            min={0}
            max={25}
            value={minPct}
            onChange={(_, val) => setMinPct(Number(val))}
            aria-label="面板最小占比"
          />
        </Box>

        <Box>
          <Typography sx={{ fontSize: '0.78rem', fontWeight: 600, mb: 0.75, color: theme.palette.text.secondary }}>
            动态面板数量（当前 {panelCount} 个）
          </Typography>
          <Stack direction="row" spacing={1}>
            <Button
              size="small"
              variant="outlined"
              disabled={panelCount <= 2}
              startIcon={<RemoveIcon sx={{ fontSize: 15 }} />}
              onClick={() => setPanelCount((c) => Math.max(2, c - 1))}
            >
              减少面板
            </Button>
            <Button
              size="small"
              variant="outlined"
              disabled={panelCount >= 5}
              startIcon={<AddIcon sx={{ fontSize: 15 }} />}
              onClick={() => setPanelCount((c) => Math.min(5, c + 1))}
            >
              新增面板
            </Button>
          </Stack>
        </Box>
      </Box>

      {/* Right: Interactive Stage + Event Log */}
      <Stack spacing={2.25} sx={{ minWidth: 0 }}>
        <Box
          sx={{
            border: `1px solid ${borderColor}`,
            borderRadius: '10px',
            bgcolor: theme.palette.background.paper,
            overflow: 'hidden',
          }}
        >
          <Box
            sx={{
              px: 2,
              py: 1.25,
              borderBottom: `1px solid ${borderColor}`,
              bgcolor: isDark ? '#141B24' : '#F8FAFC',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 1,
            }}
          >
            <Typography sx={{ fontSize: '0.84rem', fontWeight: 600 }}>
              Splitter 实时交互画布
            </Typography>
            <Typography
              className="font-mono-tabular"
              sx={{ fontSize: '0.76rem', color: theme.palette.primary.main }}
            >
              {currentSizes.length > 0
                ? formatSizes(currentSizes)
                : '拖拽分隔条或点击折叠按钮开始测试'}
            </Typography>
          </Box>

          <Box sx={{ height: 360 }} data-testid="lab-splitter-canvas">
            <Splitter
              key={`${resetSeed}-${panelCount}-${layout}`}
              layout={layout}
              lazy={lazy}
              ariaLabel="参数实验室分隔画布"
              onResizeStart={(sizes) => {
                pushLog('onResizeStart', formatSizes(sizes));
              }}
              onResize={(sizes) => {
                setCurrentSizes(sizes);
                if (lazy) {
                  pushLog('onResize (lazy)', formatSizes(sizes));
                }
              }}
              onResizeEnd={(sizes) => {
                setCurrentSizes(sizes);
                pushLog('onResizeEnd', formatSizes(sizes));
              }}
              onCollapse={(collapsed, sizes) => {
                setCurrentSizes(sizes);
                pushLog(
                  'onCollapse',
                  `collapsed=[${collapsed.map((v) => (v ? '1' : '0')).join(',')}] · ${formatSizes(sizes)}`,
                );
              }}
            >
              {panelIndices.map((idx) => {
                const isFirst = idx === 0;
                const isLast = idx === panelCount - 1;
                const panelCollapsible = collapsible
                  ? {
                      start: !isLast,
                      end: !isFirst,
                      showCollapsibleIcon: iconMode,
                    }
                  : false;

                return (
                  <Splitter.Panel
                    key={`lab-panel-${idx}`}
                    min={`${minPct}%`}
                    collapsible={panelCollapsible}
                  >
                    <Box
                      sx={{
                        height: '100%',
                        p: 2,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textAlign: 'center',
                        gap: 0.5,
                        bgcolor:
                          idx % 2 === 0
                            ? alpha(theme.palette.primary.main, isDark ? 0.07 : 0.035)
                            : theme.palette.background.paper,
                      }}
                    >
                      <Typography sx={{ fontSize: '0.92rem', fontWeight: 700 }}>
                        Panel {idx + 1}
                      </Typography>
                      <Typography sx={{ fontSize: '0.76rem', color: theme.palette.text.secondary }}>
                        min={minPct}% · {collapsible ? '可折叠' : '不可折叠'}
                      </Typography>
                      {currentSizes[idx] !== undefined && (
                        <Typography
                          className="font-mono-tabular"
                          sx={{ fontSize: '0.78rem', fontWeight: 600, color: theme.palette.primary.main }}
                        >
                          {Math.round(currentSizes[idx])} px
                        </Typography>
                      )}
                    </Box>
                  </Splitter.Panel>
                );
              })}
            </Splitter>
          </Box>
        </Box>

        {/* Event Log */}
        <Box
          sx={{
            border: `1px solid ${borderColor}`,
            borderRadius: '10px',
            bgcolor: theme.palette.background.paper,
            overflow: 'hidden',
          }}
        >
          <Box
            sx={{
              px: 2,
              py: 1.1,
              borderBottom: `1px solid ${borderColor}`,
              bgcolor: isDark ? '#141B24' : '#F8FAFC',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Typography sx={{ fontSize: '0.82rem', fontWeight: 600 }}>
              回调事件日志（最近 20 条）
            </Typography>
            <Button size="small" onClick={() => setLogs([])} sx={{ minWidth: 0, px: 1 }}>
              清空日志
            </Button>
          </Box>
          <Box
            data-testid="lab-splitter-logs"
            sx={{
              p: 1.5,
              maxHeight: 190,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 0.75,
            }}
          >
            {logs.length === 0 ? (
              <Typography sx={{ fontSize: '0.78rem', color: theme.palette.text.secondary }}>
                拖动分隔条或点击折叠箭头后，此处将实时记录 onResizeStart / onResize / onResizeEnd / onCollapse 回调。
              </Typography>
            ) : (
              logs.map((entry, idx) => (
                <React.Fragment key={entry.id}>
                  <Box
                    className="font-mono-tabular"
                    sx={{
                      display: 'flex',
                      alignItems: 'baseline',
                      gap: 1.25,
                      fontSize: '0.75rem',
                      flexWrap: 'wrap',
                    }}
                  >
                    <Box component="span" sx={{ color: theme.palette.text.secondary }}>
                      {entry.time}
                    </Box>
                    <Box component="span" sx={{ fontWeight: 600, color: theme.palette.primary.main }}>
                      {entry.event}
                    </Box>
                    <Box component="span" sx={{ color: theme.palette.text.primary }}>
                      {entry.detail}
                    </Box>
                  </Box>
                  {idx < logs.length - 1 && <Divider sx={{ borderColor }} />}
                </React.Fragment>
              ))
            )}
          </Box>
        </Box>
      </Stack>
    </Box>
  );
};
