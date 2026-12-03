import React, { useMemo, useState } from 'react';
import { Box, Button, Stack, Tab, Tabs, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import TuneIcon from '@mui/icons-material/Tune';
import {
  CalendarPanel,
  DatePicker,
  addDays,
  formatDateValue,
  startOfDay,
  type DateRangeValue,
  type PickerMode,
} from '../../components/DatePicker';
import { DocPageShell, type TocItem } from '../components/DocPageShell';
import { DemoCard } from '../components/DemoCard';
import { ApiTable, type ApiRow } from '../components/ApiTable';
import { DocCallout } from '../components/DocCallout';
import type { DocsRouteId } from '../navigation';

interface DatePickerDocsPageProps {
  onNavigate: (routeId: DocsRouteId) => void;
}

const TOC: TocItem[] = [
  { id: 'demo-dp-basic', label: '基础选择与五种粒度' },
  { id: 'demo-dp-time', label: '时间选择与快捷预设' },
  { id: 'demo-dp-range', label: '范围选择 RangePicker' },
  { id: 'demo-dp-multi', label: '多选日期与禁用规则' },
  { id: 'demo-dp-variants', label: '外观变体、尺寸与校验状态' },
  { id: 'demo-dp-calendar', label: 'CalendarPanel 日历面板' },
  { id: 'dp-rules', label: '使用说明与注意事项' },
  { id: 'dp-api', label: 'API 参考' },
];

const BASIC_CODE = `import { useState } from 'react';
import { DatePicker, type PickerMode } from 'mui-pro-kit/date-picker';

export function PickerGranularityDemo() {
  const [picker, setPicker] = useState<PickerMode>('date');
  const [value, setValue] = useState<Date | null>(new Date());

  return (
    <DatePicker
      picker={picker} // 'date' | 'week' | 'month' | 'quarter' | 'year'
      value={value}
      onChange={(next, dateStr) => {
        setValue(Array.isArray(next) ? next[0] ?? null : next);
        console.log('Selected:', dateStr);
      }}
    />
  );
}`;

const TIME_PRESETS_CODE = `import { useState } from 'react';
import { DatePicker } from 'mui-pro-kit/date-picker';

export function DateTimePresetsDemo() {
  const [value, setValue] = useState<Date | null>(new Date());

  return (
    <DatePicker
      value={value}
      showTime={{ showSecond: false, minuteStep: 5 }}
      presets={[
        { label: '今天此刻', value: () => new Date() },
        { label: '明天此时', value: () => new Date(Date.now() + 86_400_000) },
        { label: '7 天后', value: () => new Date(Date.now() + 7 * 86_400_000) },
      ]}
      onChange={(next) => setValue(Array.isArray(next) ? next[0] ?? null : next)}
    />
  );
}`;

const RANGE_CODE = `import { useState } from 'react';
import { DatePicker, type DateRangeValue } from 'mui-pro-kit/date-picker';

export function RangePickerDemo() {
  const [range, setRange] = useState<DateRangeValue | null>([
    new Date(),
    new Date(Date.now() + 6 * 86_400_000),
  ]);

  return (
    <DatePicker.RangePicker
      value={range}
      placeholder={['开始日期', '结束日期']}
      presets={[
        {
          label: '近 7 天',
          value: () => [new Date(Date.now() - 6 * 86_400_000), new Date()],
        },
        {
          label: '近 30 天',
          value: () => [new Date(Date.now() - 29 * 86_400_000), new Date()],
        },
      ]}
      onChange={(next) => setRange(next)}
    />
  );
}`;

const MULTI_DISABLED_CODE = `import { useState } from 'react';
import { DatePicker, startOfDay } from 'mui-pro-kit/date-picker';

export function MultiAndDisabledDemo() {
  const [dates, setDates] = useState<Date[]>([new Date()]);
  const today = startOfDay(new Date());

  return (
    <>
      {/* 多选标签模式 */}
      <DatePicker
        multiple
        value={dates}
        onChange={(next) => setDates(Array.isArray(next) ? next : [])}
      />

      {/* 禁用过去日期与周末 */}
      <DatePicker
        placeholder="仅可选未来工作日"
        disabledDate={(current) => {
          const day = current.getDay();
          return startOfDay(current) < today || day === 0 || day === 6;
        }}
      />
    </>
  );
}`;

const VARIANTS_CODE = `import { DatePicker } from 'mui-pro-kit/date-picker';

// 4 种视觉变体
<DatePicker variant="outlined" placeholder="Outlined" />
<DatePicker variant="filled" placeholder="Filled" />
<DatePicker variant="underlined" placeholder="Underlined" />
<DatePicker variant="borderless" placeholder="Borderless" />

// 3 种尺寸与校验状态
<DatePicker size="small" placeholder="Small" />
<DatePicker size="middle" status="warning" placeholder="Warning" />
<DatePicker size="large" status="error" placeholder="Error" />
<DatePicker disabled defaultValue={new Date()} />`;

const CALENDAR_CODE = `import { useState } from 'react';
import { CalendarPanel } from 'mui-pro-kit/date-picker';

export function CalendarPanelDemo() {
  const [selected, setSelected] = useState<Date>(new Date());

  return (
    <CalendarPanel
      fullscreen={false}
      value={selected}
      onSelect={(date) => setSelected(date)}
    />
  );
}`;

const DATE_PICKER_API: ApiRow[] = [
  { name: 'value / defaultValue', description: '受控或非受控日期值（多选模式为 Date[]）。', type: 'Date | Date[] | null', defaultValue: 'null' },
  { name: 'picker', description: '选择粒度。', type: "'date' | 'week' | 'month' | 'quarter' | 'year'", defaultValue: "'date'" },
  { name: 'multiple', description: '开启多日期标签选择模式（AntD v5.14+ 风格）。', type: 'boolean', defaultValue: 'false' },
  { name: 'showTime', description: '显示时分（秒）选择列，支持配置 step 与禁用时间。', type: 'boolean | ShowTimeOptions', defaultValue: 'false' },
  { name: 'needConfirm', description: '是否需要点击「确定」才触发 onChange。', type: 'boolean', defaultValue: 'showTime 时为 true' },
  { name: 'presets', description: '面板左侧快捷预设项，支持静态值或懒求值函数。', type: 'DatePreset<Date>[]', defaultValue: 'undefined' },
  { name: 'format', description: '显示与输入解析格式字符串（如 YYYY-MM-DD HH:mm）。', type: 'string', defaultValue: '按粒度自动推导' },
  { name: 'disabledDate', description: '返回 true 时禁用对应日历单元格。', type: '(current: Date) => boolean', defaultValue: 'undefined' },
  { name: 'disabledTime', description: '禁用小时/分钟/秒选项。', type: '(current: Date | null) => DisabledTimeConfig', defaultValue: 'undefined' },
  { name: 'minDate / maxDate', description: '可选日期的包含式上下界。', type: 'Date', defaultValue: 'undefined' },
  { name: 'size', description: '输入框高度密度。', type: "'small' | 'middle' | 'large'", defaultValue: "'middle'" },
  { name: 'variant', description: '输入框视觉变体。', type: "'outlined' | 'filled' | 'borderless' | 'underlined'", defaultValue: "'outlined'" },
  { name: 'status', description: '表单校验高亮状态。', type: "'' | 'error' | 'warning'", defaultValue: "''" },
  { name: 'allowClear / disabled', description: '是否支持悬浮清除按钮 / 禁用输入与弹层。', type: 'boolean', defaultValue: 'true / false' },
  { name: 'cellRender', description: '自定义日历单元格渲染，接收 originNode 与状态信息。', type: '(current: Date, info) => ReactNode', defaultValue: 'undefined' },
  { name: 'onChange', description: '提交选择值变化时触发。', type: '(value, dateString) => void', defaultValue: 'undefined' },
  { name: 'sx / className / style', description: '根节点 MUI sx、自定义类名与内联样式。', type: 'SxProps<Theme> / string / CSSProperties', defaultValue: 'undefined' },
];

const RANGE_PICKER_API: ApiRow[] = [
  { name: 'value / defaultValue', description: '受控或非受控起止区间元组。', type: '[Date | null, Date | null] | null', defaultValue: 'null' },
  { name: 'placeholder', description: '起止两个输入框的占位文本。', type: '[string, string]', defaultValue: '按粒度本地化' },
  { name: 'presets', description: '区间快捷预设项，鼠标悬停可预览日期跨度带。', type: 'DatePreset<DateRangeValue>[]', defaultValue: 'undefined' },
  { name: 'disabled', description: '整组禁用或单独禁用开始/结束端。', type: 'boolean | [boolean, boolean]', defaultValue: 'false' },
  { name: 'allowEmpty', description: '允许开始或结束日期单独留空。', type: '[boolean, boolean]', defaultValue: '[false, false]' },
  { name: 'onCalendarChange', description: '用户点选区间起/止中间态时触发。', type: '(dates, dateStrings, { range }) => void', defaultValue: 'undefined' },
  { name: 'onChange / onOk', description: '区间提交确认回调。', type: '(dates, dateStrings?) => void', defaultValue: 'undefined' },
  { name: 'sx / className / style', description: '根节点 MUI sx、自定义类名与内联样式。', type: 'SxProps<Theme> / string / CSSProperties', defaultValue: 'undefined' },
];

const CALENDAR_API: ApiRow[] = [
  { name: 'value / defaultValue', description: '当前激活日期。', type: 'Date', defaultValue: 'today' },
  { name: 'mode / defaultMode', description: '月视图或年视图。', type: "'month' | 'year'", defaultValue: "'month'" },
  { name: 'fullscreen', description: '全屏大格子日程模式或紧凑卡片模式。', type: 'boolean', defaultValue: 'true' },
  { name: 'cellRender', description: '向每个日期格插入日程徽标或自定义内容。', type: '(date: Date, info) => ReactNode', defaultValue: 'undefined' },
  { name: 'onSelect', description: '点击日期或切换月/年时触发，携带触发来源 source。', type: '(date: Date, info: { source }) => void', defaultValue: 'undefined' },
  { name: 'sx / className / style', description: '日历卡片根节点 MUI sx、自定义类名与内联样式。', type: 'SxProps<Theme> / string / CSSProperties', defaultValue: 'undefined' },
];

const PICKER_MODES: { value: PickerMode; label: string }[] = [
  { value: 'date', label: '日期 Date' },
  { value: 'week', label: '周 Week' },
  { value: 'month', label: '月份 Month' },
  { value: 'quarter', label: '季度 Quarter' },
  { value: 'year', label: '年份 Year' },
];

export const DatePickerDocsPage: React.FC<DatePickerDocsPageProps> = ({
  onNavigate,
}) => {
  const theme = useTheme();
  const today = useMemo(() => startOfDay(new Date()), []);

  const [apiTab, setApiTab] = useState<'date' | 'range' | 'calendar'>('date');
  const [pickerMode, setPickerMode] = useState<PickerMode>('date');
  const [basicDate, setBasicDate] = useState<Date | null>(today);
  const [dateTimeVal, setDateTimeVal] = useState<Date | null>(() => new Date());
  const [rangeVal, setRangeVal] = useState<DateRangeValue | null>(() => [
    today,
    addDays(today, 6),
  ]);
  const [multiDates, setMultiDates] = useState<Date[]>(() => [
    today,
    addDays(today, 2),
  ]);
  const [workdayDate, setWorkdayDate] = useState<Date | null>(null);
  const [calendarDate, setCalendarDate] = useState<Date>(today);
  const [calendarFullscreen, setCalendarFullscreen] = useState(false);

  return (
    <DocPageShell
      routeId="date-picker"
      title="DatePicker 日期选择器"
      description="对齐 Ant Design v5 API 习惯的 Material UI 日期时间选择套件，包含 DatePicker、DatePicker.RangePicker 与 CalendarPanel。全程使用原生 JavaScript Date，零 Day.js 依赖并自动同步 MUI 主题。"
      importStatement="import { DatePicker, RangePicker, CalendarPanel } from 'mui-pro-kit/date-picker';"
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
      {/* Demo 1: Granularity */}
      <DemoCard
        id="demo-dp-basic"
        title="基础日期选择与五种粒度"
        description={
          <>
            通过 <code>picker</code> 属性可在 <code>date</code>、<code>week</code>、<code>month</code>、<code>quarter</code>、<code>year</code> 五种选择粒度间切换，格式化文本会自动随粒度调整。
          </>
        }
        code={BASIC_CODE}
      >
        <Stack spacing={2}>
          <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
            {PICKER_MODES.map((m) => (
              <Button
                key={m.value}
                size="small"
                variant={pickerMode === m.value ? 'contained' : 'outlined'}
                onClick={() => setPickerMode(m.value)}
                sx={{ fontSize: '0.78rem', py: 0.4 }}
              >
                {m.label}
              </Button>
            ))}
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
            <DatePicker
              picker={pickerMode}
              value={basicDate}
              onChange={(next) =>
                setBasicDate(Array.isArray(next) ? next[0] ?? null : next)
              }
            />
            <Typography
              className="font-mono-tabular"
              sx={{ fontSize: '0.82rem', color: theme.palette.text.secondary }}
            >
              当前值：{basicDate ? formatDateValue(basicDate, pickerMode) : 'null'}
            </Typography>
          </Stack>
        </Stack>
      </DemoCard>

      {/* Demo 2: showTime & presets */}
      <DemoCard
        id="demo-dp-time"
        title="日期时间选择与快捷预设"
        description={
          <>
            开启 <code>showTime</code> 后右侧展示时分秒滚动列，且 <code>needConfirm</code> 默认为 <code>true</code>（点击「确定」提交）；<code>presets</code> 支持传入工厂函数 <code>() =&gt; Date</code> 保持相对时间新鲜。
          </>
        }
        code={TIME_PRESETS_CODE}
      >
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
          <DatePicker
            value={dateTimeVal}
            showTime={{ showSecond: false, minuteStep: 5 }}
            presets={[
              { label: '今天此刻', value: () => new Date() },
              { label: '明天此时', value: () => addDays(new Date(), 1) },
              { label: '7 天后', value: () => addDays(new Date(), 7) },
            ]}
            onChange={(next) =>
              setDateTimeVal(Array.isArray(next) ? next[0] ?? null : next)
            }
          />
          <Typography
            className="font-mono-tabular"
            sx={{ fontSize: '0.82rem', color: theme.palette.text.secondary }}
          >
            已提交：{dateTimeVal ? formatDateValue(dateTimeVal, 'date', 'YYYY-MM-DD HH:mm', true) : 'null'}
          </Typography>
        </Stack>
      </DemoCard>

      {/* Demo 3: RangePicker */}
      <DemoCard
        id="demo-dp-range"
        title="范围选择（RangePicker）与悬停预览"
        description={
          <>
            使用 <code>DatePicker.RangePicker</code> 选择起止区间；将鼠标移到预设项或日期格上时，面板会实时高亮区间预览色带。
          </>
        }
        code={RANGE_CODE}
      >
        <Stack spacing={1.5}>
          <DatePicker.RangePicker
            value={rangeVal}
            placeholder={['开始日期', '结束日期']}
            presets={[
              { label: '近 7 天', value: () => [addDays(today, -6), today] },
              { label: '近 30 天', value: () => [addDays(today, -29), today] },
              { label: '未来 14 天', value: () => [today, addDays(today, 13)] },
            ]}
            onChange={(next) => setRangeVal(next)}
          />
          <Typography
            className="font-mono-tabular"
            sx={{ fontSize: '0.8rem', color: theme.palette.text.secondary }}
          >
            当前区间：
            {rangeVal?.[0] ? formatDateValue(rangeVal[0], 'date') : '未选'} ~{' '}
            {rangeVal?.[1] ? formatDateValue(rangeVal[1], 'date') : '未选'}
          </Typography>
        </Stack>
      </DemoCard>

      {/* Demo 4: Multiple & DisabledDate */}
      <DemoCard
        id="demo-dp-multi"
        title="多选日期与自定义禁用规则"
        description={
          <>
            开启 <code>multiple</code> 可在一个输入框内点选多个日期并以标签展示；通过 <code>disabledDate</code> 灵活限制不可选日期（例如屏蔽历史日期与周末）。
          </>
        }
        code={MULTI_DISABLED_CODE}
      >
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={3} sx={{ alignItems: 'flex-start' }}>
          <Box sx={{ flex: 1, minWidth: 260 }}>
            <Typography sx={{ fontSize: '0.8rem', fontWeight: 600, mb: 0.75 }}>
              多日期标签选择（multiple）
            </Typography>
            <DatePicker
              multiple
              value={multiDates}
              onChange={(next) => setMultiDates(Array.isArray(next) ? next : [])}
            />
          </Box>
          <Box sx={{ flex: 1, minWidth: 240 }}>
            <Typography sx={{ fontSize: '0.8rem', fontWeight: 600, mb: 0.75 }}>
              仅限今天及之后的工作日（disabledDate）
            </Typography>
            <DatePicker
              value={workdayDate}
              placeholder="仅可选未来工作日"
              disabledDate={(current) => {
                const d = current.getDay();
                return startOfDay(current) < today || d === 0 || d === 6;
              }}
              onChange={(next) =>
                setWorkdayDate(Array.isArray(next) ? next[0] ?? null : next)
              }
            />
          </Box>
        </Stack>
      </DemoCard>

      {/* Demo 5: Variants, Sizes & Status */}
      <DemoCard
        id="demo-dp-variants"
        title="视觉变体、尺寸密度与校验状态"
        description={
          <>
            提供 <code>outlined</code>、<code>filled</code>、<code>underlined</code>、<code>borderless</code> 四种输入框变体，<code>small</code> / <code>middle</code> / <code>large</code> 三档尺寸，以及 <code>warning</code> / <code>error</code> / <code>disabled</code> 表单态。
          </>
        }
        code={VARIANTS_CODE}
      >
        <Stack spacing={2.25}>
          <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <DatePicker variant="outlined" placeholder="Outlined" />
            <DatePicker variant="filled" placeholder="Filled" />
            <DatePicker variant="underlined" placeholder="Underlined" />
            <DatePicker variant="borderless" placeholder="Borderless" />
          </Stack>
          <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <DatePicker size="small" placeholder="Small 尺寸" />
            <DatePicker size="middle" status="warning" placeholder="Warning 校验态" />
            <DatePicker size="large" status="error" placeholder="Error 校验态" />
            <DatePicker disabled defaultValue={today} />
          </Stack>
        </Stack>
      </DemoCard>

      {/* Demo 6: CalendarPanel */}
      <DemoCard
        id="demo-dp-calendar"
        title="CalendarPanel 日历面板"
        description={
          <>
            独立日历视图组件，支持紧凑卡片模式（<code>fullscreen=&#123;false&#125;</code>，适合侧栏/仪表盘）与全屏大格日程模式（<code>fullscreen=&#123;true&#125;</code>），可配合 <code>cellRender</code> 挂载自定义日程。
          </>
        }
        code={CALENDAR_CODE}
        previewSurface="subtle"
        extraActions={
          <Button
            size="small"
            variant={calendarFullscreen ? 'contained' : 'outlined'}
            onClick={() => setCalendarFullscreen((prev) => !prev)}
            sx={{ mr: 0.75, py: 0.25, px: 1.25, fontSize: '0.74rem' }}
          >
            {calendarFullscreen ? '切换紧凑卡片' : '切换全屏视图'}
          </Button>
        }
      >
        <Box sx={{ maxWidth: calendarFullscreen ? '100%' : 340 }}>
          <CalendarPanel
            fullscreen={calendarFullscreen}
            value={calendarDate}
            onSelect={(d) => setCalendarDate(d)}
          />
        </Box>
      </DemoCard>

      {/* Notes */}
      <Box component="section" id="dp-rules" className="docs-anchor-target">
        <Typography component="h2" sx={{ fontSize: '1.25rem', fontWeight: 700, mb: 1.5 }}>
          使用说明与注意事项
        </Typography>
        <DocCallout severity="info" title="原生 Date 契约与类型收窄">
          所有值属性（<code>value</code>、<code>defaultValue</code>、<code>minDate</code>、<code>maxDate</code>、<code>presets</code>）均接收原生 <code>Date</code> 实例而非 Day.js 对象。TypeScript 下单选回调中若开启严格类型检查，可通过 <code>Array.isArray(next) ? next[0] ?? null : next</code> 安全收窄多选联合类型。
        </DocCallout>
      </Box>

      {/* API Reference */}
      <Box component="section" id="dp-api" className="docs-anchor-target">
        <Typography component="h2" sx={{ fontSize: '1.25rem', fontWeight: 700, mb: 1.25 }}>
          API 参考
        </Typography>
        <Tabs
          value={apiTab}
          onChange={(_, val) => setApiTab(val)}
          sx={{ mb: 1, borderBottom: `1px solid ${theme.palette.divider}` }}
        >
          <Tab value="date" label="DatePicker" sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab value="range" label="RangePicker" sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab value="calendar" label="CalendarPanel" sx={{ textTransform: 'none', fontWeight: 600 }} />
        </Tabs>

        {apiTab === 'date' && <ApiTable rows={DATE_PICKER_API} />}
        {apiTab === 'range' && <ApiTable rows={RANGE_PICKER_API} />}
        {apiTab === 'calendar' && <ApiTable rows={CALENDAR_API} />}
      </Box>
    </DocPageShell>
  );
};
