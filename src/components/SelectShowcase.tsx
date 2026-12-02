import React, { useMemo, useRef, useState } from 'react';
import {
  Box,
  Button,
  FormControlLabel,
  Paper,
  Stack,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  Select,
  type SelectMode,
  type SelectOptionData,
  type SelectPlacement,
  type SelectRef,
  type SelectSize,
  type SelectStatus,
  type SelectValue,
  type SelectVariant,
} from './Select';

const LAB_OPTIONS: SelectOptionData[] = [
  {
    label: '核心计算服务',
    options: [
      { value: 'ecs-sh', label: '弹性计算 · 上海区' },
      { value: 'ecs-bj', label: '弹性计算 · 北京区' },
      { value: 'gpu-sz', label: 'GPU 推理集群 · 深圳区' },
    ],
  },
  {
    label: '数据与中间件',
    options: [
      { value: 'pg-ha', label: 'Cloud SQL PostgreSQL 高可用' },
      { value: 'redis-ent', label: 'Redis 企业版缓存' },
      { value: 'kafka-legacy', label: 'Kafka 2.x（已停售）', disabled: true },
    ],
  },
];

export const SelectShowcase: React.FC = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const selectRef = useRef<SelectRef | null>(null);

  const [mode, setMode] = useState<'single' | SelectMode>('multiple');
  const [size, setSize] = useState<SelectSize>('middle');
  const [variant, setVariant] = useState<SelectVariant>('outlined');
  const [status, setStatus] = useState<SelectStatus>('');
  const [placement, setPlacement] = useState<SelectPlacement>('bottomLeft');
  const [allowClear, setAllowClear] = useState(true);
  const [showSearch, setShowSearch] = useState(true);
  const [disabled, setDisabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [limitMaxCount, setLimitMaxCount] = useState(false);
  const [responsiveTags, setResponsiveTags] = useState(true);

  const [value, setValue] = useState<SelectValue>(['ecs-sh', 'pg-ha']);
  const [logs, setLogs] = useState<string[]>([
    '[init] Select 实验室已就绪（multiple 模式）',
  ]);

  const appendLog = (entry: string) => {
    setLogs((prev) => [entry, ...prev].slice(0, 8));
  };

  const handleModeChange = (next: 'single' | SelectMode | null) => {
    if (!next) return;
    setMode(next);
    if (next === 'single') {
      const first = Array.isArray(value) ? value[0] : value;
      setValue(first ?? 'ecs-sh');
    } else {
      const arr = Array.isArray(value)
        ? value
        : value !== undefined && value !== null
          ? [value]
          : ['ecs-sh'];
      setValue(arr);
    }
    appendLog(`[mode] 切换为 ${next}`);
  };

  const formattedValue = useMemo(() => JSON.stringify(value ?? null), [value]);

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1.35fr) 360px' },
        gap: 2.5,
        alignItems: 'start',
      }}
    >
      {/* Left: Live Stage + Event Log */}
      <Stack spacing={2}>
        <Paper
          variant="outlined"
          sx={{
            p: 3,
            borderRadius: '10px',
            bgcolor: theme.palette.background.paper,
            minHeight: 240,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 2.5,
          }}
        >
          <Box>
            <Typography sx={{ fontSize: '0.88rem', fontWeight: 700, mb: 0.5 }}>
              Select 实时交互舞台
            </Typography>
            <Typography
              sx={{ fontSize: '0.78rem', color: theme.palette.text.secondary, mb: 2 }}
            >
              通过右侧控制面板实时组合 mode / variant / size / status / maxCount / placement，观察交互与受控值变化。
            </Typography>

            <Select
              ref={selectRef}
              data-testid="lab-select"
              ariaLabel="Select 交互实验室组件"
              mode={mode === 'single' ? undefined : mode}
              size={size}
              variant={variant}
              status={status}
              placement={placement}
              allowClear={allowClear}
              showSearch={showSearch}
              disabled={disabled}
              loading={loading}
              maxCount={mode !== 'single' && limitMaxCount ? 3 : undefined}
              maxTagCount={
                mode !== 'single' && responsiveTags ? 'responsive' : undefined
              }
              tokenSeparators={mode === 'tags' ? [',', ' '] : undefined}
              options={LAB_OPTIONS}
              value={value}
              placeholder="请选择云资源节点..."
              onChange={(nextVal) => {
                setValue(nextVal);
                appendLog(`[onChange] ${JSON.stringify(nextVal ?? null)}`);
              }}
              onSelect={(v) => appendLog(`[onSelect] ${JSON.stringify(v)}`)}
              onDeselect={(v) => appendLog(`[onDeselect] ${JSON.stringify(v)}`)}
              onClear={() => appendLog('[onClear] 已清空')}
              onSearch={(q) => {
                if (q) appendLog(`[onSearch] "${q}"`);
              }}
              sx={{ width: '100%', maxWidth: 460 }}
            />
          </Box>

          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <Button
              size="small"
              variant="outlined"
              onClick={() => selectRef.current?.focus()}
            >
              ref.focus()
            </Button>
            <Button
              size="small"
              variant="outlined"
              onClick={() => {
                const emptyVal = mode === 'single' ? undefined : [];
                setValue(emptyVal);
                appendLog('[action] 外部重置值');
              }}
            >
              清空受控值
            </Button>
            <Box
              component="code"
              className="font-mono-tabular"
              sx={{
                ml: 'auto',
                px: 1.25,
                py: 0.45,
                borderRadius: '6px',
                fontSize: '0.75rem',
                color: theme.palette.primary.main,
                bgcolor: alpha(theme.palette.primary.main, isDark ? 0.16 : 0.08),
              }}
            >
              value = {formattedValue}
            </Box>
          </Stack>
        </Paper>

        <Paper
          variant="outlined"
          sx={{
            p: 2,
            borderRadius: '10px',
            bgcolor: isDark ? '#111720' : '#F8FAFC',
          }}
        >
          <Typography sx={{ fontSize: '0.78rem', fontWeight: 700, mb: 1 }}>
            实时事件追踪日志
          </Typography>
          <Stack spacing={0.5}>
            {logs.map((line, i) => (
              <Typography
                key={`${i}-${line}`}
                className="font-mono-tabular"
                sx={{
                  fontSize: '0.74rem',
                  color: i === 0 ? theme.palette.text.primary : theme.palette.text.secondary,
                }}
              >
                {line}
              </Typography>
            ))}
          </Stack>
        </Paper>
      </Stack>

      {/* Right: Controls */}
      <Paper
        variant="outlined"
        sx={{
          p: 2.25,
          borderRadius: '10px',
          bgcolor: theme.palette.background.paper,
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
        }}
      >
        <Typography sx={{ fontSize: '0.88rem', fontWeight: 700 }}>
          属性调试器
        </Typography>

        <Box>
          <Typography sx={{ fontSize: '0.75rem', color: theme.palette.text.secondary, mb: 0.6 }}>
            mode
          </Typography>
          <ToggleButtonGroup
            size="small"
            exclusive
            fullWidth
            value={mode}
            onChange={(_, v) => handleModeChange(v)}
          >
            <ToggleButton value="single" sx={{ textTransform: 'none' }}>single</ToggleButton>
            <ToggleButton value="multiple" sx={{ textTransform: 'none' }}>multiple</ToggleButton>
            <ToggleButton value="tags" sx={{ textTransform: 'none' }}>tags</ToggleButton>
          </ToggleButtonGroup>
        </Box>

        <Box>
          <Typography sx={{ fontSize: '0.75rem', color: theme.palette.text.secondary, mb: 0.6 }}>
            size
          </Typography>
          <ToggleButtonGroup
            size="small"
            exclusive
            fullWidth
            value={size}
            onChange={(_, v) => v && setSize(v)}
          >
            <ToggleButton value="small" sx={{ textTransform: 'none' }}>small</ToggleButton>
            <ToggleButton value="middle" sx={{ textTransform: 'none' }}>middle</ToggleButton>
            <ToggleButton value="large" sx={{ textTransform: 'none' }}>large</ToggleButton>
          </ToggleButtonGroup>
        </Box>

        <Box>
          <Typography sx={{ fontSize: '0.75rem', color: theme.palette.text.secondary, mb: 0.6 }}>
            variant
          </Typography>
          <ToggleButtonGroup
            size="small"
            exclusive
            fullWidth
            value={variant}
            onChange={(_, v) => v && setVariant(v)}
          >
            <ToggleButton value="outlined" sx={{ textTransform: 'none', px: 0.75 }}>outlined</ToggleButton>
            <ToggleButton value="filled" sx={{ textTransform: 'none', px: 0.75 }}>filled</ToggleButton>
            <ToggleButton value="underlined" sx={{ textTransform: 'none', px: 0.75 }}>under</ToggleButton>
            <ToggleButton value="borderless" sx={{ textTransform: 'none', px: 0.75 }}>none</ToggleButton>
          </ToggleButtonGroup>
        </Box>

        <Box>
          <Typography sx={{ fontSize: '0.75rem', color: theme.palette.text.secondary, mb: 0.6 }}>
            status
          </Typography>
          <ToggleButtonGroup
            size="small"
            exclusive
            fullWidth
            value={status}
            onChange={(_, v) => v !== null && setStatus(v)}
          >
            <ToggleButton value="" sx={{ textTransform: 'none' }}>default</ToggleButton>
            <ToggleButton value="warning" sx={{ textTransform: 'none' }}>warning</ToggleButton>
            <ToggleButton value="error" sx={{ textTransform: 'none' }}>error</ToggleButton>
          </ToggleButtonGroup>
        </Box>

        <Box>
          <Typography sx={{ fontSize: '0.75rem', color: theme.palette.text.secondary, mb: 0.6 }}>
            placement
          </Typography>
          <ToggleButtonGroup
            size="small"
            exclusive
            fullWidth
            value={placement}
            onChange={(_, v) => v && setPlacement(v)}
          >
            <ToggleButton value="bottomLeft" sx={{ textTransform: 'none', px: 0.5, fontSize: '0.72rem' }}>bottomL</ToggleButton>
            <ToggleButton value="bottomRight" sx={{ textTransform: 'none', px: 0.5, fontSize: '0.72rem' }}>bottomR</ToggleButton>
            <ToggleButton value="topLeft" sx={{ textTransform: 'none', px: 0.5, fontSize: '0.72rem' }}>topL</ToggleButton>
            <ToggleButton value="topRight" sx={{ textTransform: 'none', px: 0.5, fontSize: '0.72rem' }}>topR</ToggleButton>
          </ToggleButtonGroup>
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', rowGap: 0.25 }}>
          <FormControlLabel
            control={<Switch size="small" checked={allowClear} onChange={(e) => setAllowClear(e.target.checked)} />}
            label={<Typography sx={{ fontSize: '0.78rem' }}>allowClear</Typography>}
          />
          <FormControlLabel
            control={<Switch size="small" checked={showSearch} onChange={(e) => setShowSearch(e.target.checked)} />}
            label={<Typography sx={{ fontSize: '0.78rem' }}>showSearch</Typography>}
          />
          <FormControlLabel
            control={<Switch size="small" checked={disabled} onChange={(e) => setDisabled(e.target.checked)} />}
            label={<Typography sx={{ fontSize: '0.78rem' }}>disabled</Typography>}
          />
          <FormControlLabel
            control={<Switch size="small" checked={loading} onChange={(e) => setLoading(e.target.checked)} />}
            label={<Typography sx={{ fontSize: '0.78rem' }}>loading</Typography>}
          />
          {mode !== 'single' && (
            <>
              <FormControlLabel
                control={<Switch size="small" checked={limitMaxCount} onChange={(e) => setLimitMaxCount(e.target.checked)} />}
                label={<Typography sx={{ fontSize: '0.78rem' }}>maxCount=3</Typography>}
              />
              <FormControlLabel
                control={<Switch size="small" checked={responsiveTags} onChange={(e) => setResponsiveTags(e.target.checked)} />}
                label={<Typography sx={{ fontSize: '0.78rem' }}>responsive</Typography>}
              />
            </>
          )}
        </Box>
      </Paper>
    </Box>
  );
};
