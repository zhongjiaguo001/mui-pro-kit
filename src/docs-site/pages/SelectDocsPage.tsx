import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Avatar,
  Box,
  Button,
  Chip,
  Divider,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import FilterListRoundedIcon from '@mui/icons-material/FilterListRounded';
import PersonOutlineRoundedIcon from '@mui/icons-material/PersonOutlineRounded';
import {
  Select,
  type SelectLabeledValue,
  type SelectOptionData,
  type SelectPlacement,
  type SelectSize,
} from '../../components/Select';
import { DocPageShell, type TocItem } from '../components/DocPageShell';
import { DemoCard } from '../components/DemoCard';
import { ApiTable, type ApiRow } from '../components/ApiTable';
import { DocCallout } from '../components/DocCallout';
import type { DocsRouteId } from '../navigation';

interface SelectDocsPageProps {
  onNavigate: (routeId: DocsRouteId) => void;
}

const TOC: TocItem[] = [
  { id: 'select-basic', label: '基础用法与状态' },
  { id: 'select-search', label: '搜索、过滤与排序' },
  { id: 'select-multiple', label: '多选、数量上限与标签折叠' },
  { id: 'select-tags', label: '标签模式与自动分词' },
  { id: 'select-group-render', label: '分组、自定义字段与选项渲染' },
  { id: 'select-remote', label: '远程异步搜索' },
  { id: 'select-popup-render', label: '扩展下拉菜单 (popupRender)' },
  { id: 'select-variants', label: '尺寸、变体、校验与弹出位置' },
  { id: 'select-virtual', label: '万级大数据虚拟滚动' },
  { id: 'select-api', label: 'API 参考' },
];

const BASIC_OPTIONS: SelectOptionData[] = [
  { value: 'shanghai', label: '上海数据中心' },
  { value: 'beijing', label: '北京主集群' },
  { value: 'shenzhen', label: '深圳边缘节点' },
  { value: 'hangzhou', label: '杭州灾备区', disabled: true },
  { value: 'singapore', label: '新加坡亚太节点' },
];

const SEARCH_OPTIONS: SelectOptionData[] = [
  { value: 'react', label: 'React 19', pinyin: 'react qian duan' },
  { value: 'mui', label: 'Material UI v9', pinyin: 'mui material ui' },
  { value: 'tanstack', label: 'TanStack Table v9', pinyin: 'tanstack table' },
  { value: 'rsbuild', label: 'Rsbuild / Rspack', pinyin: 'rsbuild rspack' },
  { value: 'typescript', label: 'TypeScript 7', pinyin: 'typescript ts' },
  { value: 'emotion', label: 'Emotion CSS-in-JS', pinyin: 'emotion' },
  { value: 'vitest', label: 'Vitest 测试框架', pinyin: 'vitest test' },
];

const TAG_OPTIONS: SelectOptionData[] = [
  { value: 'React', label: 'React' },
  { value: 'TypeScript', label: 'TypeScript' },
  { value: 'Material UI', label: 'Material UI' },
  { value: 'DataGrid', label: 'DataGrid' },
  { value: 'Design System', label: 'Design System' },
  { value: 'Accessibility', label: 'Accessibility' },
];

interface MemberOption extends SelectOptionData {
  id?: string;
  name?: string;
  role?: string;
  department?: string;
  members?: MemberOption[];
}

const GROUPED_MEMBERS: MemberOption[] = [
  {
    name: '前端架构组',
    members: [
      { id: 'u-lin', name: '林致远', role: '架构师', department: '基础组件' },
      { id: 'u-su', name: '苏婉晴', role: '资深工程师', department: '设计系统' },
    ],
  },
  {
    name: '数据平台组',
    members: [
      { id: 'u-chen', name: '陈明轩', role: '技术负责人', department: '实时数仓' },
      { id: 'u-zhao', name: '赵若溪', role: '可视化专家', department: 'BI 引擎' },
    ],
  },
];

const REMOTE_DIRECTORY = [
  { value: 'org-101', label: '星河智造科技（上海）' },
  { value: 'org-102', label: '博雅半导体研发中心' },
  { value: 'org-103', label: '云帆精密制造集团' },
  { value: 'org-104', label: '启明工业软件股份' },
  { value: 'org-105', label: '华岳新能源装备' },
  { value: 'org-106', label: '深蓝量子计算实验室' },
  { value: 'org-107', label: '天枢跨境物流平台' },
  { value: 'org-108', label: '极光智能视觉科技' },
];

const BIG_DATA_OPTIONS: SelectOptionData[] = Array.from(
  { length: 10000 },
  (_, index) => ({
    value: `sku-${String(index + 1).padStart(5, '0')}`,
    label: `SKU-${String(index + 1).padStart(5, '0')} · 工业传感器模块 #${index + 1}`,
  }),
);

const TAG_ACCENT_COLORS = ['#1976D2', '#0D9488', '#7C3AED', '#D97706', '#E11D48'];

const SELECT_PROPS_ROWS: ApiRow[] = [
  {
    name: 'value / defaultValue',
    description: '当前选中的值（受控 / 非受控）；单选为 string | number | LabeledValue，多选/标签模式为数组。',
    type: 'SelectValue',
  },
  {
    name: 'options',
    description: '声明式选项数据源，支持扁平数组或带 options 子数组的分组结构；也兼容 <Select.Option> / <Select.OptGroup> 子节点。',
    type: 'SelectOptionData[]',
  },
  {
    name: 'mode',
    description: '选择模式：省略为单选；multiple 为多选；tags 支持回车或分隔符自由创建标签。',
    type: "'multiple' | 'tags'",
  },
  {
    name: 'showSearch',
    description: '是否开启内联输入过滤。单选默认 false，多选/标签模式默认 true。',
    type: 'boolean',
    defaultValue: '单选 false / 多选 true',
  },
  {
    name: 'filterOption',
    description: '过滤策略：true 按 optionFilterProp 忽略大小写子串匹配；false 关闭本地过滤（用于远程异步搜索）；或传入自定义谓词函数。',
    type: 'boolean | ((input: string, option: OptionType) => boolean)',
    defaultValue: 'true',
  },
  {
    name: 'filterSort',
    description: '对过滤后的候选项进行自定义排序的比较函数。',
    type: '(a, b, { searchValue }) => number',
  },
  {
    name: 'allowClear',
    description: '悬停或聚焦时展示一键清空按钮，支持传入 { clearIcon } 自定义清除图标。',
    type: 'boolean | { clearIcon?: ReactNode }',
    defaultValue: 'false',
  },
  {
    name: 'maxCount',
    description: '多选 / 标签模式下的最大可选数量；达到上限后自动禁用其余未选项并展示计数徽标。',
    type: 'number',
  },
  {
    name: 'maxTagCount',
    description: '多选 / 标签模式下最多展示的标签个数，传入 responsive 会通过 ResizeObserver 自适应折叠为 +N。',
    type: "number | 'responsive'",
  },
  {
    name: 'maxTagPlaceholder',
    description: '隐藏标签溢出项的自定义占位渲染函数或节点。',
    type: 'ReactNode | ((omitted: SelectLabeledValue[]) => ReactNode)',
  },
  {
    name: 'maxTagTextLength',
    description: '单个标签文本最大字符数，超出部分自动省略。',
    type: 'number',
  },
  {
    name: 'tokenSeparators',
    description: 'tags 模式下的自动分词分隔符数组，例如 [",", " "]。',
    type: 'string[]',
  },
  {
    name: 'fieldNames',
    description: '自定义选项对象中的 label、value、options 与 groupLabel 字段名映射。',
    type: '{ label?: string; value?: string; options?: string; groupLabel?: string }',
  },
  {
    name: 'labelInValue',
    description: '是否将 onChange / value 包装为 { value, label, key } 对象而非原始值。',
    type: 'boolean',
    defaultValue: 'false',
  },
  {
    name: 'optionRender / tagRender / labelRender',
    description: '分别自定义下拉选项行、多选标签与单选触发器内已选内容的渲染结构。',
    type: 'Function',
  },
  {
    name: 'popupRender / dropdownRender',
    description: '自定义包裹下拉菜单（如在底部添加“新增选项”表单栏）。',
    type: '(menu: ReactNode) => ReactNode',
  },
  {
    name: 'size / variant / status',
    description: 'Material UI 风格高度规格（32 / 40 / 48px）、外观变体与校验状态。',
    type: "'small' | 'middle' | 'large' · 'outlined' | 'filled' | 'borderless' | 'underlined' · '' | 'error' | 'warning'",
    defaultValue: "'middle' / 'outlined'",
  },
  {
    name: 'placement / popupMatchSelectWidth',
    description: '弹层相对触发器的定位方向，以及下拉面板是否与触发器等宽（可传 boolean 或固定像素值）。',
    type: "'bottomLeft' | 'bottomRight' | 'topLeft' | 'topRight' · boolean | number",
    defaultValue: "'bottomLeft' / true",
  },
  {
    name: 'virtual / listHeight / listItemHeight',
    description: '虚拟滚动开关（>= 48 条自动启用窗口化渲染）、列表最大高度与单行高度。',
    type: 'boolean / number / number',
    defaultValue: 'true / 256 / 36',
  },
  {
    name: 'onChange / onSelect / onDeselect / onSearch / onClear / onOpenChange',
    description: '完整的选择变更、搜索输入、清空与弹层显隐事件回调。',
    type: 'Callbacks',
  },
];

const OPTION_AND_REF_ROWS: ApiRow[] = [
  {
    name: 'SelectOptionData.value',
    description: '选项唯一值（分组头无需提供 value，而是提供 options 子数组）。',
    type: 'string | number',
  },
  {
    name: 'SelectOptionData.label',
    description: '选项展示内容，支持字符串或 ReactNode。',
    type: 'ReactNode',
  },
  {
    name: 'SelectOptionData.disabled',
    description: '是否禁用该选项（禁用后不可选中，已选禁用标签也不可删除）。',
    type: 'boolean',
    defaultValue: 'false',
  },
  {
    name: 'SelectOptionData.options',
    description: '当该项存在 options 数组时自动渲染为不可选的分组标题行。',
    type: 'SelectOptionData[]',
  },
  {
    name: 'SelectRef.focus() / blur()',
    description: '通过 ref 编程式聚焦或失焦选择器输入框/触发器。',
    type: '() => void',
  },
  {
    name: 'SelectRef.scrollTo(optionIndex)',
    description: '在下拉打开时滚动到指定序号的可选项（兼容虚拟滚动与常规列表）。',
    type: '(optionIndex: number) => void',
  },
];

const BASIC_CODE = `import { Select } from 'mui-pro-kit/select';

const options = [
  { value: 'shanghai', label: '上海数据中心' },
  { value: 'beijing', label: '北京主集群' },
  { value: 'hangzhou', label: '杭州灾备区', disabled: true },
];

export function BasicDemo() {
  return (
    <Select
      defaultValue="shanghai"
      allowClear
      options={options}
      sx={{ width: 220 }}
    />
  );
}`;

const SEARCH_CODE = `import { Select } from 'mui-pro-kit/select';

<Select
  showSearch
  allowClear
  placeholder="搜索技术栈（支持按名称或拼音关键字）"
  options={options}
  filterOption={(input, option) =>
    String(option.label ?? '').toLowerCase().includes(input.toLowerCase()) ||
    String(option.pinyin ?? '').toLowerCase().includes(input.toLowerCase())
  }
  filterSort={(a, b) =>
    String(a.label ?? '').localeCompare(String(b.label ?? ''))
  }
  sx={{ width: 320 }}
/>`;

const MULTIPLE_CODE = `import { Select } from 'mui-pro-kit/select';

<Select
  mode="multiple"
  allowClear
  maxCount={3}
  maxTagCount="responsive"
  placeholder="最多选择 3 个标签"
  defaultValue={['React', 'Material UI']}
  options={tagOptions}
  sx={{ width: 340 }}
/>`;

const TAGS_CODE = `import { Select } from 'mui-pro-kit/select';

<Select
  mode="tags"
  allowClear
  tokenSeparators={[',', ' ']}
  placeholder="输入后按 Enter 或输入逗号/空格自动生成标签"
  defaultValue={['React', 'TypeScript']}
  options={tagOptions}
  sx={{ width: '100%', maxWidth: 460 }}
/>`;

const GROUP_CODE = `import { Select } from 'mui-pro-kit/select';

<Select
  showSearch
  labelInValue
  fieldNames={{ label: 'name', value: 'id', options: 'members', groupLabel: 'name' }}
  options={groupedMembers}
  optionRender={(option) => (
    <div>
      <strong>{option.data.name}</strong> · {option.data.role}
    </div>
  )}
  sx={{ width: 340 }}
/>`;

const REMOTE_CODE = `import { Select } from 'mui-pro-kit/select';

<Select
  mode="multiple"
  showSearch
  filterOption={false}
  loading={fetching}
  options={remoteOptions}
  onSearch={handleRemoteSearch}
  notFoundContent={fetching ? undefined : '输入关键字搜索企业客户'}
  sx={{ width: 360 }}
/>`;

const POPUP_RENDER_CODE = `import { Select } from 'mui-pro-kit/select';

<Select
  placeholder="选择或新增审批流节点"
  options={items}
  popupRender={(menu) => (
    <>
      {menu}
      <Divider />
      <Stack direction="row" spacing={1} sx={{ p: 1 }}>
        <TextField size="small" value={draft} onChange={(e) => setDraft(e.target.value)} />
        <Button size="small" onClick={addItem}>新增</Button>
      </Stack>
    </>
  )}
  sx={{ width: 320 }}
/>`;

const VARIANTS_CODE = `<Select size="small" variant="outlined" options={options} />
<Select size="middle" variant="filled" status="warning" options={options} />
<Select size="large" variant="underlined" status="error" options={options} />
<Select variant="borderless" prefix="区域:" placement="topLeft" options={options} />`;

const VIRTUAL_CODE = `import { Select } from 'mui-pro-kit/select';

// 超过 50 条自动启用窗口化虚拟渲染，仅挂载视口及缓冲行
<Select
  showSearch
  allowClear
  virtual
  listHeight={272}
  listItemHeight={34}
  options={tenThousandOptions}
  placeholder="从 10,000 条 SKU 中快速检索"
  sx={{ width: 360 }}
/>`;

export const SelectDocsPage: React.FC<SelectDocsPageProps> = ({ onNavigate }) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  // Demo 1: Basic
  const [basicVal, setBasicVal] = useState<string | undefined>('shanghai');
  const [jsxVal, setJsxVal] = useState<string | undefined>('canary');

  // Demo 2: Search & Sort
  const [searchVal, setSearchVal] = useState<string | undefined>('mui');

  // Demo 3: Multiple + maxCount + tagRender
  const [multiVal, setMultiVal] = useState<string[]>(['React', 'Material UI']);
  const [customTagVal, setCustomTagVal] = useState<string[]>([
    'React',
    'TypeScript',
    'DataGrid',
    'Accessibility',
  ]);

  // Demo 4: Tags + tokenSeparators
  const [tagsVal, setTagsVal] = useState<string[]>(['React', 'TypeScript']);

  // Demo 5: Group + fieldNames + labelInValue + optionRender
  const [memberVal, setMemberVal] = useState<SelectLabeledValue | undefined>({
    value: 'u-lin',
    label: '林致远',
  });

  // Demo 6: Remote Async Search
  const [remoteValue, setRemoteValue] = useState<string[]>(['org-101']);
  const [remoteOptions, setRemoteOptions] = useState<SelectOptionData[]>([
    REMOTE_DIRECTORY[0],
  ]);
  const [remoteLoading, setRemoteLoading] = useState(false);
  const remoteTimerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (remoteTimerRef.current !== null) {
        window.clearTimeout(remoteTimerRef.current);
      }
    },
    [],
  );

  const handleRemoteSearch = (query: string) => {
    if (remoteTimerRef.current !== null) {
      window.clearTimeout(remoteTimerRef.current);
    }
    const trimmed = query.trim();
    if (!trimmed) {
      setRemoteLoading(false);
      setRemoteOptions(REMOTE_DIRECTORY.slice(0, 4));
      return;
    }
    setRemoteLoading(true);
    remoteTimerRef.current = window.setTimeout(() => {
      const matched = REMOTE_DIRECTORY.filter((item) =>
        item.label.toLowerCase().includes(trimmed.toLowerCase()),
      );
      setRemoteOptions(matched);
      setRemoteLoading(false);
    }, 320);
  };

  // Demo 7: popupRender
  const [customItems, setCustomItems] = useState<SelectOptionData[]>([
    { value: 'finance', label: '财务初审' },
    { value: 'legal', label: '法务合规复核' },
    { value: 'vp', label: '副总裁终批' },
  ]);
  const [workflowVal, setWorkflowVal] = useState<string | undefined>('finance');
  const [newItemName, setNewItemName] = useState('');

  const handleAddWorkflowItem = () => {
    const clean = newItemName.trim();
    if (!clean) return;
    const newVal = `node-${Date.now()}`;
    setCustomItems((prev) => [...prev, { value: newVal, label: clean }]);
    setWorkflowVal(newVal);
    setNewItemName('');
  };

  // Demo 8: Sizes & Placement
  const [demoSize, setDemoSize] = useState<SelectSize>('middle');
  const [demoPlacement, setDemoPlacement] =
    useState<SelectPlacement>('bottomLeft');

  // Demo 9: Big Data
  const [bigDataVal, setBigDataVal] = useState<string | undefined>('sku-00042');

  // API tabs
  const [apiTab, setApiTab] = useState(0);

  const bigDataSummary = useMemo(
    () =>
      BIG_DATA_OPTIONS.find((item) => item.value === bigDataVal)?.label ??
      '未选择',
    [bigDataVal],
  );

  return (
    <DocPageShell
      routeId="select"
      title="Select 选择器"
      description="遵循纯正 Material UI 视觉语言（Outlined / Filled / Standard 下划线输入框、MUI Chip 多选标签、Paper elevation={8} + MenuItem 菜单行）与无头 selectCore 引擎构建，覆盖单选、搜索排序、多选限流、自由标签分词、分组自定义渲染、远程异步检索与万级虚拟滚动。"
      toc={TOC}
      onNavigate={onNavigate}
    >
      <DocCallout severity="tip" title="原生 Material UI 视觉规范，全面响应主题与暗色模式">
        Select 采用标准 Material UI 表单高度（<code>small</code> 32px / <code>middle</code> 40px /{' '}
        <code>large</code> 48px）、MUI <code>Chip</code> 多选标签与 <code>Paper elevation={8}</code>{' '}
        下拉菜单，4 种变体（outlined / filled / underlined / borderless）均自动继承主题色板与暗色模式。
      </DocCallout>

      {/* Demo 1: Basic */}
      <DemoCard
        id="select-basic"
        title="基础用法、状态与 JSX 子节点"
        description="支持受控/非受控模式、allowClear 一键清空、disabled、loading 加载态，同时兼容声明式 options 数组与 <Select.Option> 子节点写法。"
        code={BASIC_CODE}
      >
        <Stack direction="row" spacing={1.75} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
          <Select
            data-testid="demo-basic-select"
            ariaLabel="基础单选数据中心"
            value={basicVal}
            allowClear
            options={BASIC_OPTIONS}
            placeholder="请选择数据中心"
            onChange={(val) => setBasicVal(val as string | undefined)}
            sx={{ width: 210 }}
          />
          <Select
            ariaLabel="禁用状态选择器"
            defaultValue="beijing"
            disabled
            options={BASIC_OPTIONS}
            sx={{ width: 170 }}
          />
          <Select
            ariaLabel="加载状态选择器"
            defaultValue="shanghai"
            loading
            options={BASIC_OPTIONS}
            sx={{ width: 170 }}
          />
          <Select
            ariaLabel="JSX 子节点模式选择器"
            value={jsxVal}
            allowClear
            placeholder="发布通道"
            onChange={(val) => setJsxVal(val as string | undefined)}
            sx={{ width: 180 }}
          >
            <Select.Option value="stable">Stable 正式版</Select.Option>
            <Select.Option value="canary">Canary 灰度版</Select.Option>
            <Select.Option value="nightly" disabled>
              Nightly（维护中）
            </Select.Option>
          </Select>
        </Stack>
        <Typography
          sx={{ mt: 1.5, fontSize: '0.8rem', color: theme.palette.text.secondary }}
        >
          当前数据中心：
          <Box component="code" className="font-mono-tabular" sx={{ ml: 0.5, color: theme.palette.primary.main }}>
            {basicVal ?? 'undefined'}
          </Box>
          {' · '}发布通道：
          <Box component="code" className="font-mono-tabular" sx={{ ml: 0.5, color: theme.palette.primary.main }}>
            {jsxVal ?? 'undefined'}
          </Box>
        </Typography>
      </DemoCard>

      {/* Demo 2: Search & Sort */}
      <DemoCard
        id="select-search"
        title="带搜索框、自定义过滤与排序"
        description="开启 showSearch 后支持内联键入过滤与键盘 ArrowDown / ArrowUp / Enter / Escape 导航；通过 filterOption 与 filterSort 自定义匹配与排序规则。"
        code={SEARCH_CODE}
      >
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
          <Select
            data-testid="demo-search-select"
            ariaLabel="搜索技术栈"
            showSearch
            allowClear
            value={searchVal}
            options={SEARCH_OPTIONS}
            placeholder="输入关键字或拼音过滤..."
            filterOption={(input, option) =>
              String(option.label ?? '')
                .toLowerCase()
                .includes(input.toLowerCase()) ||
              String(option.pinyin ?? '')
                .toLowerCase()
                .includes(input.toLowerCase())
            }
            filterSort={(optionA, optionB) =>
              String(optionA.label ?? '').localeCompare(String(optionB.label ?? ''))
            }
            onChange={(val) => setSearchVal(val as string | undefined)}
            sx={{ width: { xs: '100%', sm: 320 } }}
          />
          <Typography sx={{ fontSize: '0.8rem', color: theme.palette.text.secondary }}>
            已选技术栈：
            <Box component="code" className="font-mono-tabular" sx={{ ml: 0.5, color: theme.palette.primary.main }}>
              {searchVal ?? '(空)'}
            </Box>
          </Typography>
        </Stack>
      </DemoCard>

      {/* Demo 3: Multiple + maxCount + maxTagCount + tagRender */}
      <DemoCard
        id="select-multiple"
        title="多选模式、数量上限与响应式标签折叠"
        description="支持 mode='multiple'、maxCount 上限锁定与计数徽标、maxTagCount='responsive' 自动折叠为 +N（含 Tooltip 悬浮摘要）以及自定义 tagRender。"
        code={MULTIPLE_CODE}
      >
        <Stack spacing={2.25}>
          <Box>
            <Typography sx={{ fontSize: '0.8rem', fontWeight: 600, mb: 0.75 }}>
              最大可选 3 项（maxCount=3，超出自动禁用未选项，支持 Backspace 逐个删除）
            </Typography>
            <Select
              data-testid="demo-multiple-select"
              ariaLabel="多选限流标签"
              mode="multiple"
              allowClear
              maxCount={3}
              value={multiVal}
              options={TAG_OPTIONS}
              placeholder="请选择最多 3 个标签"
              onChange={(val) => setMultiVal((val as string[]) ?? [])}
              sx={{ width: '100%', maxWidth: 440 }}
            />
          </Box>
          <Box>
            <Typography sx={{ fontSize: '0.8rem', fontWeight: 600, mb: 0.75 }}>
              响应式折叠 + 自定义 tagRender + maxTagTextLength=10
            </Typography>
            <Select
              ariaLabel="自定义标签渲染多选"
              mode="multiple"
              allowClear
              maxTagCount={2}
              maxTagTextLength={10}
              value={customTagVal}
              options={TAG_OPTIONS}
              onChange={(val) => setCustomTagVal((val as string[]) ?? [])}
              tagRender={({ label, value, closable, onClose, isMaxTag }) => {
                if (isMaxTag) {
                  return (
                    <Chip
                      size="small"
                      label={label}
                      sx={{
                        height: 22,
                        fontSize: '0.74rem',
                        fontWeight: 600,
                      }}
                    />
                  );
                }
                const colorIdx =
                  Math.abs(String(value).length) % TAG_ACCENT_COLORS.length;
                const color = TAG_ACCENT_COLORS[colorIdx];
                return (
                  <Chip
                    size="small"
                    label={label}
                    onDelete={closable ? (e) => onClose(e) : undefined}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    sx={{
                      height: 22,
                      fontSize: '0.75rem',
                      fontWeight: 500,
                      color,
                      bgcolor: alpha(color, isDark ? 0.2 : 0.1),
                      border: `1px solid ${alpha(color, 0.3)}`,
                      '& .MuiChip-deleteIcon': {
                        fontSize: 14,
                        color: alpha(color, 0.75),
                        '&:hover': { color },
                      },
                    }}
                  />
                );
              }}
              sx={{ width: '100%', maxWidth: 440 }}
            />
          </Box>
        </Stack>
      </DemoCard>

      {/* Demo 4: Tags Mode & tokenSeparators */}
      <DemoCard
        id="select-tags"
        title="标签模式与自动分词 (tokenSeparators)"
        description="设置 mode='tags' 允许输入不在预设列表中的任意条目；配置 tokenSeparators={[',', ' ']} 后，输入或粘贴逗号/空格分隔的词条会自动拆分为独立标签。"
        code={TAGS_CODE}
      >
        <Select
          data-testid="demo-tags-select"
          ariaLabel="自动分词标签输入"
          mode="tags"
          allowClear
          tokenSeparators={[',', ' ']}
          value={tagsVal}
          options={TAG_OPTIONS}
          placeholder="输入自定义词条，按 Enter 或逗号/空格自动分词"
          onChange={(val) => setTagsVal((val as string[]) ?? [])}
          sx={{ width: '100%', maxWidth: 480 }}
        />
        <Typography
          sx={{ mt: 1.25, fontSize: '0.8rem', color: theme.palette.text.secondary }}
        >
          当前标签列表：
          <Box component="code" className="font-mono-tabular" sx={{ ml: 0.5, color: theme.palette.primary.main }}>
            {JSON.stringify(tagsVal)}
          </Box>
        </Typography>
      </DemoCard>

      {/* Demo 5: Groups, fieldNames, labelInValue, optionRender */}
      <DemoCard
        id="select-group-render"
        title="选项分组、自定义字段映射与富文本渲染"
        description="通过 fieldNames 直接绑定后端数据结构（id / name / members），结合 optionRender 渲染头像与角色元信息，并开启 labelInValue 获取完整键值对象。"
        code={GROUP_CODE}
      >
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ alignItems: { md: 'center' } }}>
          <Select<SelectLabeledValue | undefined, MemberOption>
            ariaLabel="按部门分组选择负责人"
            showSearch
            allowClear
            labelInValue
            value={memberVal}
            fieldNames={{
              label: 'name',
              value: 'id',
              options: 'members',
              groupLabel: 'name',
            }}
            options={GROUPED_MEMBERS}
            placeholder="选择项目负责人"
            onChange={(val) => setMemberVal(val)}
            optionRender={(option) => {
              const member = option.data as MemberOption;
              return (
                <Stack direction="row" spacing={1.1} sx={{ alignItems: 'center', py: 0.25 }}>
                  <Avatar
                    sx={{
                      width: 24,
                      height: 24,
                      fontSize: '0.72rem',
                      bgcolor: alpha(theme.palette.primary.main, isDark ? 0.28 : 0.14),
                      color: theme.palette.primary.main,
                      fontWeight: 700,
                    }}
                  >
                    {String(member.name ?? '?').slice(0, 1)}
                  </Avatar>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontSize: '0.83rem', fontWeight: 600, lineHeight: 1.25 }}>
                      {member.name}
                    </Typography>
                    <Typography sx={{ fontSize: '0.72rem', color: theme.palette.text.secondary }}>
                      {member.role} · {member.department}
                    </Typography>
                  </Box>
                </Stack>
              );
            }}
            sx={{ width: { xs: '100%', sm: 320 } }}
          />
          <Box
            component="code"
            className="font-mono-tabular"
            sx={{
              px: 1.25,
              py: 0.75,
              borderRadius: '6px',
              fontSize: '0.76rem',
              bgcolor: alpha(theme.palette.primary.main, isDark ? 0.12 : 0.06),
              color: theme.palette.text.primary,
            }}
          >
            {memberVal
              ? `{ value: "${memberVal.value}", label: "${String(memberVal.label ?? '')}" }`
              : 'undefined'}
          </Box>
        </Stack>
      </DemoCard>

      {/* Demo 6: Remote Async Search */}
      <DemoCard
        id="select-remote"
        title="远程异步搜索（带已选标签缓存）"
        description="设置 filterOption={false} 关闭本地过滤，在 onSearch 中异步请求候选列表；已选中的标签即使在后续搜索结果中未返回，也会通过内置标签缓存保留完整文案。"
        code={REMOTE_CODE}
      >
        <Select
          ariaLabel="远程搜索企业客户"
          mode="multiple"
          showSearch
          allowClear
          filterOption={false}
          loading={remoteLoading}
          value={remoteValue}
          options={remoteOptions}
          onSearch={handleRemoteSearch}
          onChange={(val) => setRemoteValue((val as string[]) ?? [])}
          placeholder="输入「智造」「半导体」「量子」体验远程检索"
          notFoundContent={
            remoteLoading ? undefined : (
              <Typography variant="caption" color="text.secondary">
                未匹配到企业客户，请尝试输入「科技」「集团」
              </Typography>
            )
          }
          sx={{ width: '100%', maxWidth: 440 }}
        />
      </DemoCard>

      {/* Demo 7: popupRender */}
      <DemoCard
        id="select-popup-render"
        title="扩展下拉菜单 (popupRender)"
        description="使用 popupRender（兼容 dropdownRender 别名）在选项列表底部注入“快捷新增”输入框，无需离开当前表单即可动态扩充可选项。"
        code={POPUP_RENDER_CODE}
      >
        <Select
          data-testid="demo-popup-render-select"
          ariaLabel="可扩展审批节点选择器"
          value={workflowVal}
          options={customItems}
          placeholder="选择或新增审批节点"
          onChange={(val) => setWorkflowVal(val as string | undefined)}
          popupRender={(menu) => (
            <>
              {menu}
              <Divider />
              <Stack
                direction="row"
                spacing={1}
                sx={{ p: 1, alignItems: 'center' }}
                onMouseDown={(e) => e.stopPropagation()}
              >
                <TextField
                  size="small"
                  placeholder="输入新审批节点名称"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddWorkflowItem();
                    }
                  }}
                  slotProps={{
                    htmlInput: {
                      'data-testid': 'demo-popup-add-input',
                      style: { fontSize: '0.82rem', padding: '6px 10px' },
                    },
                  }}
                  sx={{ flex: 1 }}
                />
                <Button
                  data-testid="demo-popup-add-btn"
                  size="small"
                  variant="text"
                  startIcon={<AddRoundedIcon sx={{ fontSize: 16 }} />}
                  onClick={handleAddWorkflowItem}
                  sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}
                >
                  添加
                </Button>
              </Stack>
            </>
          )}
          sx={{ width: { xs: '100%', sm: 340 } }}
        />
      </DemoCard>

      {/* Demo 8: Sizes, Variants, Status, Prefix & Placement */}
      <DemoCard
        id="select-variants"
        title="尺寸、外观变体、校验状态与弹出方向"
        description="提供 small / middle / large 三档尺寸、outlined / filled / borderless / underlined 四种外观、error / warning 校验态、prefix 前缀及四向弹出定位。"
        code={VARIANTS_CODE}
      >
        <Stack spacing={2.5}>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <Typography sx={{ fontSize: '0.78rem', color: theme.palette.text.secondary, mr: 0.5 }}>
              尺寸：
            </Typography>
            {(['small', 'middle', 'large'] as const).map((sz) => (
              <Button
                key={sz}
                size="small"
                variant={demoSize === sz ? 'contained' : 'outlined'}
                onClick={() => setDemoSize(sz)}
                sx={{ minWidth: 68, textTransform: 'none' }}
              >
                {sz}
              </Button>
            ))}
            <Typography sx={{ fontSize: '0.78rem', color: theme.palette.text.secondary, ml: 1.5, mr: 0.5 }}>
              弹出方向：
            </Typography>
            {(['bottomLeft', 'bottomRight', 'topLeft', 'topRight'] as const).map(
              (pl) => (
                <Button
                  key={pl}
                  size="small"
                  variant={demoPlacement === pl ? 'contained' : 'outlined'}
                  onClick={() => setDemoPlacement(pl)}
                  sx={{ textTransform: 'none' }}
                >
                  {pl}
                </Button>
              ),
            )}
          </Stack>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
              gap: 1.75,
            }}
          >
            <Select
              size={demoSize}
              placement={demoPlacement}
              variant="outlined"
              defaultValue="shanghai"
              prefix={<FilterListRoundedIcon sx={{ fontSize: 16 }} />}
              options={BASIC_OPTIONS}
              popupMatchSelectWidth={false}
            />
            <Select
              size={demoSize}
              placement={demoPlacement}
              variant="filled"
              defaultValue="beijing"
              prefix={<PersonOutlineRoundedIcon sx={{ fontSize: 16 }} />}
              options={BASIC_OPTIONS}
            />
            <Select
              size={demoSize}
              placement={demoPlacement}
              variant="outlined"
              status="warning"
              defaultValue="shenzhen"
              options={BASIC_OPTIONS}
            />
            <Select
              size={demoSize}
              placement={demoPlacement}
              variant="underlined"
              status="error"
              placeholder="校验错误态（underlined）"
              options={BASIC_OPTIONS}
            />
            <Select
              size={demoSize}
              placement={demoPlacement}
              variant="borderless"
              defaultValue="singapore"
              prefix="无边框："
              options={BASIC_OPTIONS}
            />
          </Box>
        </Stack>
      </DemoCard>

      {/* Demo 9: 10,000-Option Virtual Scroll */}
      <DemoCard
        id="select-virtual"
        title="万级大数据虚拟滚动"
        description="当候选列表超过 50 条且 virtual={true}（默认）时，SelectDropdown 自动通过 computeVirtualRange 仅渲染可视区与缓冲区的少量 DOM 节点，10,000 条选项零卡顿。"
        code={VIRTUAL_CODE}
      >
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
          <Select
            data-testid="demo-virtual-select"
            ariaLabel="万级大数据虚拟滚动选择器"
            showSearch
            allowClear
            virtual
            listHeight={272}
            listItemHeight={36}
            value={bigDataVal}
            options={BIG_DATA_OPTIONS}
            placeholder="从 10,000 条 SKU 中快速搜索"
            onChange={(val) => setBigDataVal(val as string | undefined)}
            sx={{ width: { xs: '100%', sm: 360 } }}
          />
          <Typography
            className="font-mono-tabular"
            sx={{ fontSize: '0.8rem', color: theme.palette.text.secondary }}
          >
            总数据量：10,000 条 · 当前选中：{bigDataSummary}
          </Typography>
        </Stack>
      </DemoCard>

      {/* API Reference */}
      <Box component="section" id="select-api" className="docs-anchor-target">
        <Typography component="h2" sx={{ fontSize: '1.35rem', fontWeight: 700, mb: 1.5 }}>
          API 参考
        </Typography>
        <Tabs
          value={apiTab}
          onChange={(_, v) => setApiTab(v)}
          sx={{ mb: 2, borderBottom: `1px solid ${theme.palette.divider}` }}
        >
          <Tab label="Select Props" sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab label="Option 数据结构与 SelectRef" sx={{ textTransform: 'none', fontWeight: 600 }} />
        </Tabs>

        {apiTab === 0 ? (
          <ApiTable rows={SELECT_PROPS_ROWS} />
        ) : (
          <ApiTable rows={OPTION_AND_REF_ROWS} />
        )}
      </Box>
    </DocPageShell>
  );
};
