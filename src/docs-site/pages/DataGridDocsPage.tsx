import React, { useCallback, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import PlayArrowOutlinedIcon from '@mui/icons-material/PlayArrowOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import FilterListIcon from '@mui/icons-material/FilterList';
import ViewColumnIcon from '@mui/icons-material/ViewColumn';
import SaveAltIcon from '@mui/icons-material/SaveAlt';
import {
  DataGridPro,
  GridActionsCellItem,
  parseQuickFilterInput,
  useGridApiRef,
  type GridColDef,
  type GridEditMode,
  type GridRowId,
  type GridSidebarPanel,
} from '../../components/DataGridPro';
import { useMessage } from '../../components/Message';
import { DocPageShell, type TocItem } from '../components/DocPageShell';
import { DemoCard } from '../components/DemoCard';
import { ApiTable, type ApiRow } from '../components/ApiTable';
import { DocCallout } from '../components/DocCallout';
import type { DocsRouteId } from '../navigation';

interface DataGridDocsPageProps {
  onNavigate: (routeId: DocsRouteId) => void;
}

type DemoOrder = {
  id: string;
  orderNo: string;
  customer: string;
  region: '华东' | '华南' | '华北';
  industry: string;
  amount: number;
  status: 'settled' | 'processing' | 'pending';
  createdAt: string;
  owner: string;
  itemsCount: number;
};

const SAMPLE_ORDERS: DemoOrder[] = [
  { id: '1', orderNo: 'SO-1001', customer: '星河智造', region: '华东', industry: '智能制造', amount: 128000, status: 'settled', createdAt: '2026-03-10', owner: '林致远', itemsCount: 4 },
  { id: '2', orderNo: 'SO-1002', customer: '博雅半导体', region: '华东', industry: '芯片封测', amount: 368500, status: 'processing', createdAt: '2026-03-12', owner: '陈思琪', itemsCount: 7 },
  { id: '3', orderNo: 'SO-1003', customer: '南岳新能源', region: '华南', industry: '储能设备', amount: 245000, status: 'settled', createdAt: '2026-03-15', owner: '周明轩', itemsCount: 5 },
  { id: '4', orderNo: 'SO-1004', customer: '云帆医疗', region: '华南', industry: '医疗器械', amount: 96400, status: 'pending', createdAt: '2026-03-18', owner: '许嘉宁', itemsCount: 2 },
  { id: '5', orderNo: 'SO-1005', customer: '北辰航空', region: '华北', industry: '高端装备', amount: 512000, status: 'processing', createdAt: '2026-03-21', owner: '赵景行', itemsCount: 9 },
  { id: '6', orderNo: 'SO-1006', customer: '启明软件', region: '华北', industry: '工业软件', amount: 184000, status: 'settled', createdAt: '2026-03-24', owner: '孙若涵', itemsCount: 3 },
];

const VIEW_ICON = <VisibilityOutlinedIcon style={{ fontSize: 17 }} />;
const DEL_ICON = <DeleteOutlineIcon style={{ fontSize: 17 }} />;
const COPY_ICON = <ContentCopyOutlinedIcon style={{ fontSize: 15 }} />;

const STATUS_OPTIONS = [
  { value: 'settled', label: '已结算' },
  { value: 'processing', label: '履行中' },
  { value: 'pending', label: '待审核' },
];

const TOC: TocItem[] = [
  { id: 'demo-dg-basic', label: '基础表格与排序分页' },
  { id: 'demo-dg-edit', label: '行内编辑、校验与撤销' },
  { id: 'demo-dg-pin-actions', label: '列固定、勾选与操作列' },
  { id: 'demo-dg-detail', label: '主从明细与列头筛选' },
  { id: 'demo-dg-hierarchy', label: '树形数据、行分组与聚合' },
  { id: 'demo-dg-external', label: '外部工具栏与 apiRef' },
  { id: 'dg-rules', label: '核心开发约束' },
  { id: 'dg-api', label: 'API 参考' },
];

const BASIC_CODE = `import { useMemo } from 'react';
import { DataGridPro, type GridColDef } from 'mui-pro-kit/data-grid';

type OrderRow = {
  id: string;
  orderNo: string;
  customer: string;
  region: string;
  amount: number;
  status: 'settled' | 'processing' | 'pending';
  createdAt: string;
};

export function BasicOrdersGrid({ rows }: { rows: OrderRow[] }) {
  const columns = useMemo<GridColDef<OrderRow>[]>(
    () => [
      { field: 'orderNo', headerName: '订单号', width: 120 },
      { field: 'customer', headerName: '客户名称', flex: 1, minWidth: 160 },
      { field: 'region', headerName: '区域', width: 100 },
      {
        field: 'amount',
        headerName: '金额',
        type: 'number',
        width: 140,
        valueFormatter: (v) => \`¥\${Number(v ?? 0).toLocaleString('zh-CN')}\`,
      },
      {
        field: 'status',
        headerName: '状态',
        type: 'singleSelect',
        width: 110,
        valueOptions: [
          { value: 'settled', label: '已结算' },
          { value: 'processing', label: '履行中' },
          { value: 'pending', label: '待审核' },
        ],
      },
      { field: 'createdAt', headerName: '创建日期', type: 'date', width: 126 },
    ],
    [],
  );

  return (
    <DataGridPro<OrderRow>
      rows={rows}
      columns={columns}
      height={380}
      pageSizeOptions={[5, 10, 25]}
      initialState={{
        pagination: { paginationModel: { page: 0, pageSize: 5 } },
      }}
      slotProps={{
        toolbar: { showQuickFilter: true, quickFilterPlaceholder: '搜索订单号或客户...' },
      }}
    />
  );
}`;

const EDIT_CODE = `import { useMemo, useState } from 'react';
import { DataGridPro, type GridColDef } from 'mui-pro-kit/data-grid';

export function EditableOrdersGrid({ initialRows }: { initialRows: OrderRow[] }) {
  const [rows, setRows] = useState(initialRows);

  const columns = useMemo<GridColDef<OrderRow>[]>(
    () => [
      { field: 'orderNo', headerName: '订单号', width: 116 },
      { field: 'customer', headerName: '客户名称', flex: 1, minWidth: 150, editable: true },
      {
        field: 'amount',
        headerName: '金额 (需 >= 0)',
        type: 'number',
        width: 150,
        editable: true,
        valueFormatter: (v) => \`¥\${Number(v ?? 0).toLocaleString('zh-CN')}\`,
        preProcessEditCellProps: ({ props }) => {
          const num = Number(props.value);
          return Number.isNaN(num) || num < 0
            ? { ...props, error: '金额不能为负数' }
            : { ...props, value: num, error: false };
        },
      },
      {
        field: 'status',
        headerName: '状态',
        type: 'singleSelect',
        width: 116,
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
    <DataGridPro<OrderRow>
      rows={rows}
      columns={columns}
      height={360}
      editMode="cell"
      cellSelection
      processRowUpdate={(newRow) => {
        if (newRow.amount < 0) throw new Error('金额不能为负数');
        setRows((prev) => prev.map((r) => (r.id === newRow.id ? newRow : r)));
        return newRow;
      }}
    />
  );
}`;

const PIN_ACTIONS_CODE = `import { useMemo, useState } from 'react';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import {
  DataGridPro,
  GridActionsCellItem,
  type GridColDef,
} from 'mui-pro-kit/data-grid';

const VIEW_ICON = <VisibilityOutlinedIcon style={{ fontSize: 17 }} />;
const DEL_ICON = <DeleteOutlineIcon style={{ fontSize: 17 }} />;
const COPY_ICON = <ContentCopyOutlinedIcon style={{ fontSize: 15 }} />;

export function PinnedActionsGrid({ initialRows }: { initialRows: OrderRow[] }) {
  const [rows, setRows] = useState(initialRows);

  const columns = useMemo<GridColDef<OrderRow>[]>(
    () => [
      { field: 'orderNo', headerName: '订单号', width: 120 },
      { field: 'customer', headerName: '客户名称', width: 180 },
      { field: 'region', headerName: '区域', width: 110 },
      { field: 'industry', headerName: '行业', width: 140 },
      { field: 'owner', headerName: '负责人', width: 120 },
      {
        field: 'amount',
        headerName: '金额',
        type: 'number',
        width: 140,
        valueFormatter: (v) => \`¥\${Number(v ?? 0).toLocaleString('zh-CN')}\`,
      },
      { field: 'createdAt', headerName: '创建日期', type: 'date', width: 130 },
      {
        field: 'actions',
        type: 'actions',
        headerName: '操作',
        width: 112,
        getActions: ({ row }) => [
          <GridActionsCellItem key="view" icon={VIEW_ICON} label="查看" onClick={() => console.log(row)} />,
          <GridActionsCellItem
            key="del"
            icon={DEL_ICON}
            label="删除"
            color="error"
            onClick={() => setRows((prev) => prev.filter((r) => r.id !== row.id))}
          />,
          <GridActionsCellItem key="copy" icon={COPY_ICON} label="复制单号" showInMenu onClick={() => navigator.clipboard.writeText(row.orderNo)} />,
        ],
      },
    ],
    [],
  );

  return (
    <DataGridPro<OrderRow>
      rows={rows}
      columns={columns}
      height={340}
      checkboxSelection
      showToolbar={false}
      hideFooterPagination
      pinnedColumnsSectionSeparator="border-and-shadow"
      initialState={{ pinnedColumns: { left: ['orderNo'], right: ['actions'] } }}
      onDeleteSelectedRows={(ids) =>
        setRows((prev) => prev.filter((r) => !ids.includes(r.id)))
      }
    />
  );
}`;

const DETAIL_HEADER_FILTER_CODE = `import { DataGridPro } from 'mui-pro-kit/data-grid';

<DataGridPro<OrderRow>
  rows={rows}
  columns={columns}
  height={400}
  headerFilters
  showToolbar={false}
  hideFooter
  getDetailPanelContent={({ row }) => (
    <div style={{ padding: '12px 16px' }}>
      <strong>{row.orderNo} · {row.customer}</strong>
      <div>行业：{row.industry} · 负责人：{row.owner} · 明细项：{row.itemsCount} 项</div>
    </div>
  )}
  getDetailPanelHeight={() => 'auto'}
  keepDetailContentMounted
/>`;

const HIERARCHY_CODE = `import { DataGridPro } from 'mui-pro-kit/data-grid';

// 行分组 + 聚合汇总模式
<DataGridPro<OrderRow>
  rows={rows}
  columns={columns}
  height={380}
  showToolbar={false}
  hideFooter
  rowGroupingModel={['region']}
  aggregationModel={{ amount: 'sum', itemsCount: 'avg' }}
  defaultGroupingExpansionDepth={1}
/>

// 或切换为客户端树形数据模式
<DataGridPro<OrderRow>
  rows={rows}
  columns={columns}
  height={380}
  treeData
  getTreeDataPath={(row) => [row.region, row.industry, row.orderNo]}
  groupingColDef={{ headerName: '区域 / 行业 / 订单', width: 240 }}
  defaultGroupingExpansionDepth={1}
/>`;

const EXTERNAL_API_CODE = `import { useState } from 'react';
import { Button, Stack, TextField } from '@mui/material';
import {
  DataGridPro,
  parseQuickFilterInput,
  useGridApiRef,
  type GridSidebarPanel,
} from 'mui-pro-kit/data-grid';

export function ExternalControlledGrid({ rows, columns }) {
  const apiRef = useGridApiRef<OrderRow>();
  const [sidebarPanel, setSidebarPanel] = useState<GridSidebarPanel | null>(null);

  return (
    <>
      <Stack direction="row" spacing={1} useFlexGap sx={{ mb: 1.5, flexWrap: 'wrap' }}>
        <TextField
          size="small"
          placeholder="外部搜索订单..."
          onChange={(e) =>
            apiRef.current?.setQuickFilterValues(parseQuickFilterInput(e.target.value))
          }
        />
        <Button onClick={(e) => apiRef.current?.showFilterPanel(undefined, e.currentTarget)}>
          筛选条件
        </Button>
        <Button onClick={(e) => apiRef.current?.showColumnsPanel(e.currentTarget)}>
          列管理
        </Button>
        <Button onClick={() => apiRef.current?.exportDataAsCsv({ fileName: 'orders' })}>
          导出 CSV
        </Button>
      </Stack>

      <DataGridPro<OrderRow>
        apiRef={apiRef}
        rows={rows}
        columns={columns}
        height={340}
        showToolbar={false}
        sidebarPanel={sidebarPanel}
        onSidebarPanelChange={setSidebarPanel}
      />
    </>
  );
}`;

const CORE_API_ROWS: ApiRow[] = [
  { name: 'rows', required: true, description: '行数据数组；使用服务端 dataSource 时可传 []。', type: 'R[]', defaultValue: '—' },
  { name: 'columns', required: true, description: '声明式列配置数组，务必用 useMemo 保持引用稳定。', type: 'GridColDef<R>[]', defaultValue: '—' },
  { name: 'getRowId', description: '自定义行唯一标识提取函数。', type: '(row: R) => GridRowId', defaultValue: 'row.id' },
  { name: 'apiRef', description: '命令式 API 引用（由 useGridApiRef<R>() 创建）。', type: 'RefObject<GridApiPro<R> | null>', defaultValue: 'undefined' },
  { name: 'height', description: '表格容器高度（autoHeight 为 true 时忽略）。', type: 'number | string', defaultValue: '620' },
  { name: 'autoHeight', description: '按可见行自动撑开高度，不出现内部纵向滚动条。', type: 'boolean', defaultValue: 'false' },
  { name: 'density', description: '行与表头紧凑度（受控）。', type: "'compact' | 'standard' | 'comfortable'", defaultValue: "'standard'" },
  { name: 'showToolbar', description: '是否显示内置顶部工具栏（MUI X v8 对齐，优先于 disableToolbar）。', type: 'boolean', defaultValue: 'true' },
  { name: 'hideFooter', description: '是否隐藏底部状态与分页栏。', type: 'boolean', defaultValue: 'false' },
  { name: 'pagination', description: '是否启用分页；关闭后自动启用行虚拟化渲染全量行。', type: 'boolean', defaultValue: 'true' },
  { name: 'headerFilters', description: '在表头下方渲染列级快捷筛选输入行与操作符切换。', type: 'boolean', defaultValue: 'false' },
  { name: 'checkboxSelection', description: '在左侧固定注入行多选复选框列（支持 Shift+Click 连选）。', type: 'boolean', defaultValue: 'false' },
  { name: 'cellSelection', description: '开启类 Excel 单元格矩形框选、实时汇总、拖拽填充与 TSV 剪贴板粘贴。', type: 'boolean', defaultValue: 'false' },
  { name: 'editMode', description: '行内编辑粒度：单元格级或整行原子编辑。', type: "'cell' | 'row'", defaultValue: "'cell'" },
  { name: 'processRowUpdate', description: '同步或异步提交编辑结果；抛出异常时自动回滚旧值。', type: '(newRow: R, oldRow: R) => R | Promise<R>', defaultValue: 'undefined' },
  { name: 'pinnedColumns', description: '受控的左右固定列字段列表。', type: '{ left?: string[]; right?: string[] }', defaultValue: '{}' },
  { name: 'getDetailPanelContent', description: '开启主从明细展开列并返回行详情内容。', type: '(params: { id; row }) => ReactNode', defaultValue: 'undefined' },
  { name: 'treeData / getTreeDataPath', description: '开启客户端树形层级数据并指定每行的路径分段数组。', type: 'boolean / (row: R) => string[]', defaultValue: 'false' },
  { name: 'rowGroupingModel', description: '按列字段进行多级行分组。', type: 'string[]', defaultValue: '[]' },
  { name: 'aggregationModel', description: '列聚合规则（在分组行与底部汇总行展示）。', type: "Record<string, 'sum' | 'avg' | 'min' | 'max' | 'size'>", defaultValue: '{}' },
  { name: 'pivotMode / pivotModel', description: '切换至交互式透视表模式并配置行列值维度。', type: 'boolean / GridPivotModel', defaultValue: 'false' },
  { name: 'dataSource / lazyLoading', description: '服务端分页排序筛选数据源、LRU 缓存与视口分块懒加载。', type: 'GridDataSource<R> / boolean', defaultValue: 'undefined' },
  { name: 'localeText', description: '深度合并的国际化文案字典（内置 GRID_ZH_CN_LOCALE_TEXT / GRID_EN_US_LOCALE_TEXT）。', type: 'GridLocaleTextInput', defaultValue: 'GRID_ZH_CN_LOCALE_TEXT' },
  { name: 'getRowClassName / getCellClassName', description: '按行或按单元格动态返回自定义 CSS 类名（行/单元格不写阻塞性内联视觉样式，无需 !important 即可通过 sx / styleOverrides 覆写）。', type: '(params) => string', defaultValue: 'undefined' },
  { name: 'sx / className / style', description: '根容器 MUI sx、类名与内联样式；亦支持 createTheme({ components: { MuiDataGrid: { defaultProps, styleOverrides } } }) 主题覆写（配合 gridClasses 与 mui-pro-kit/data-grid/themeAugmentation）。', type: 'SxProps<Theme> / string / CSSProperties', defaultValue: 'undefined' },
];

const COLDEF_API_ROWS: ApiRow[] = [
  { name: 'field', required: true, description: '列唯一键名，默认对应行对象的同名属性。', type: 'string', defaultValue: '—' },
  { name: 'headerName', description: '列头显示标题。', type: 'string', defaultValue: 'field' },
  { name: 'type', description: '列语义类型，决定对齐方式、筛选操作符与行内编辑器。', type: "'string' | 'number' | 'date' | 'dateTime' | 'boolean' | 'singleSelect' | 'actions'", defaultValue: "'string'" },
  { name: 'width / flex', description: '固定像素宽度或按剩余视口比例分配宽度（可配 minWidth / maxWidth）。', type: 'number', defaultValue: '150' },
  { name: 'editable', description: '允许该列单元格行内编辑（需配合 processRowUpdate）。', type: 'boolean', defaultValue: 'false' },
  { name: 'valueOptions', description: 'singleSelect 列的下拉选项列表。', type: 'Array<string | { value; label }>', defaultValue: 'undefined' },
  { name: 'valueGetter / valueFormatter', description: '派生计算值与显示文本格式化管道。', type: '(value, row) => V / string', defaultValue: 'undefined' },
  { name: 'preProcessEditCellProps', description: '行内编辑实时校验钩子，返回 { value, error }。', type: '(params) => { value; error?: boolean | string }', defaultValue: 'undefined' },
  { name: 'getActions', description: 'actions 列的声明式操作项列表，配合 GridActionsCellItem 使用。', type: '(params: GridRowParams<R>) => ReactElement[]', defaultValue: 'undefined' },
  { name: 'renderCell / renderEditCell', description: '自定义显示单元格或自定义行内编辑器渲染器。', type: '(params) => ReactNode', defaultValue: 'undefined' },
  { name: 'cellClassName / headerClassName', description: '列级自定义单元格类名与列头类名（支持静态字符串或按单元格/列头参数动态返回）。', type: 'string | ((params) => string)', defaultValue: 'undefined' },
];

const APIREF_ROWS: ApiRow[] = [
  { name: 'exportState() / restoreState(s)', description: '序列化与原子恢复排序、筛选、列宽、列序、固定列与分组视图快照。', type: '() => GridPersistedState' },
  { name: 'setQuickFilterValues(vals)', description: '以命令式更新快速搜索词数组（常用于外部搜索框）。', type: '(values: string[]) => void' },
  { name: 'showFilterPanel(field?, anchor?)', description: '打开筛选面板（支持锚定外部按钮，无工具栏时自动回退右侧停靠栏）。', type: '(field?: string, anchorEl?: HTMLElement) => void' },
  { name: 'showColumnsPanel(anchor?)', description: '打开列显隐与排序管理面板。', type: '(anchorEl?: HTMLElement) => void' },
  { name: 'exportDataAsCsv / Excel / Json / Print', description: '触发 UTF-8 BOM CSV、原生 OOXML .xlsx、JSON 导出或打印预览弹窗。', type: '(options?) => void' },
  { name: 'undo() / redo() / getEditHistoryState()', description: '撤销/重做编辑、粘贴与填充批次并读取历史栈状态。', type: '() => void / GridEditHistorySummary' },
  { name: 'updateRows(updates)', description: '批量新增、局部补丁更新或删除行（带 _action: "delete"）。', type: '(updates) => void' },
  { name: 'subscribeEvent(event, handler)', description: '订阅内置 20 项表格生命周期事件，返回取消订阅函数。', type: '(event: GridEventName, fn) => () => void' },
];

const BASIC_PAGE_SIZE_OPTIONS = [5, 10];
const BASIC_INITIAL_STATE = {
  pagination: { paginationModel: { page: 0, pageSize: 5 } },
};
const BASIC_SLOT_PROPS = {
  toolbar: {
    showQuickFilter: true,
    quickFilterPlaceholder: '搜索订单号或客户...',
  },
};
const DEMO_ROW_GROUPING_MODEL = ['region'];
const DEMO_AGGREGATION_MODEL = {
  amount: 'sum' as const,
  itemsCount: 'avg' as const,
};
const DEMO_TREE_GROUPING_COL_DEF = {
  headerName: '区域 / 行业 / 订单',
  width: 224,
};
const getDemoOrderTreePath = (row: DemoOrder) => [
  row.region,
  row.industry,
  row.orderNo,
];

export const DataGridDocsPage: React.FC<DataGridDocsPageProps> = ({
  onNavigate,
}) => {
  const theme = useTheme();
  const [messageApi, contextHolder] = useMessage({ top: 72 });
  const [apiTab, setApiTab] = useState<'props' | 'coldef' | 'apiref'>('props');

  // Demo 2: Editable
  const [editRows, setEditRows] = useState<DemoOrder[]>(() =>
    SAMPLE_ORDERS.map((r) => ({ ...r })),
  );
  const [editMode, setEditMode] = useState<GridEditMode>('cell');

  // Demo 3: Pin + Actions
  const [pinRows, setPinRows] = useState<DemoOrder[]>(() =>
    SAMPLE_ORDERS.map((r) => ({ ...r })),
  );

  // Demo 5: Hierarchy switcher
  const [hierarchyMode, setHierarchyMode] = useState<'grouping' | 'tree'>('grouping');

  // Demo 6: External toolbar + apiRef
  const externalApiRef = useGridApiRef<DemoOrder>();
  const [externalSearch, setExternalSearch] = useState('');
  const [externalSidebar, setExternalSidebar] = useState<GridSidebarPanel | null>(null);

  const basicColumns = useMemo<GridColDef<DemoOrder>[]>(
    () => [
      { field: 'orderNo', headerName: '订单号', width: 112 },
      { field: 'customer', headerName: '客户名称', flex: 1, minWidth: 140 },
      { field: 'region', headerName: '区域', width: 88 },
      {
        field: 'amount',
        headerName: '金额',
        type: 'number',
        width: 128,
        valueFormatter: (v) => `¥${Number(v ?? 0).toLocaleString('zh-CN')}`,
      },
      {
        field: 'status',
        headerName: '状态',
        type: 'singleSelect',
        width: 108,
        valueOptions: STATUS_OPTIONS,
      },
      { field: 'createdAt', headerName: '创建日期', type: 'date', width: 122 },
    ],
    [],
  );

  const editColumns = useMemo<GridColDef<DemoOrder>[]>(
    () => [
      { field: 'orderNo', headerName: '订单号', width: 110 },
      { field: 'customer', headerName: '客户名称', flex: 1, minWidth: 140, editable: true },
      {
        field: 'amount',
        headerName: '金额 (需 >= 0)',
        type: 'number',
        width: 148,
        editable: true,
        valueFormatter: (v) => `¥${Number(v ?? 0).toLocaleString('zh-CN')}`,
        preProcessEditCellProps: ({ props }) => {
          const num = Number(props.value);
          if (Number.isNaN(num) || num < 0) {
            return { ...props, error: '金额不能为负数' };
          }
          return { ...props, value: num, error: false };
        },
      },
      {
        field: 'status',
        headerName: '状态',
        type: 'singleSelect',
        width: 112,
        editable: true,
        valueOptions: STATUS_OPTIONS,
      },
    ],
    [],
  );

  const handleDeletePinRow = useCallback(
    (id: GridRowId) => {
      setPinRows((prev) => prev.filter((r) => r.id !== id));
      messageApi.info(`已删除行 ${String(id)}`);
    },
    [messageApi],
  );

  const pinColumns = useMemo<GridColDef<DemoOrder>[]>(
    () => [
      { field: 'orderNo', headerName: '订单号', width: 115 },
      { field: 'customer', headerName: '客户名称', width: 165 },
      { field: 'region', headerName: '区域', width: 100 },
      { field: 'industry', headerName: '所属行业', width: 130 },
      { field: 'owner', headerName: '负责人', width: 110 },
      {
        field: 'amount',
        headerName: '金额',
        type: 'number',
        width: 135,
        valueFormatter: (v) => `¥${Number(v ?? 0).toLocaleString('zh-CN')}`,
      },
      { field: 'createdAt', headerName: '创建日期', type: 'date', width: 124 },
      {
        field: 'actions',
        type: 'actions',
        headerName: '操作',
        width: 108,
        getActions: ({ row }) => [
          <GridActionsCellItem
            key="view"
            icon={VIEW_ICON}
            label="查看"
            onClick={() => messageApi.info(`查看订单 ${row.orderNo}（${row.customer}）`)}
          />,
          <GridActionsCellItem
            key="del"
            icon={DEL_ICON}
            label="删除"
            color="error"
            onClick={() => handleDeletePinRow(row.id)}
          />,
          <GridActionsCellItem
            key="copy"
            icon={COPY_ICON}
            label="复制单号"
            showInMenu
            onClick={() => {
              navigator.clipboard?.writeText(row.orderNo).catch(() => {});
              messageApi.success(`已复制单号 ${row.orderNo}`);
            }}
          />,
        ],
      },
    ],
    [handleDeletePinRow, messageApi],
  );

  const hierarchyColumns = useMemo<GridColDef<DemoOrder>[]>(
    () => [
      { field: 'orderNo', headerName: '订单号', width: 116 },
      { field: 'customer', headerName: '客户名称', flex: 1, minWidth: 140 },
      { field: 'region', headerName: '区域', width: 96 },
      { field: 'industry', headerName: '行业', width: 120 },
      {
        field: 'amount',
        headerName: '金额',
        type: 'number',
        width: 136,
        valueFormatter: (v) => `¥${Number(v ?? 0).toLocaleString('zh-CN')}`,
      },
      {
        field: 'itemsCount',
        headerName: '明细项数',
        type: 'number',
        width: 108,
      },
    ],
    [],
  );

  const renderDetailPanel = useCallback(
    ({ row }: { id: GridRowId; row: DemoOrder }) => (
      <Box
        sx={{
          px: 2.5,
          py: 1.5,
          display: 'flex',
          flexWrap: 'wrap',
          gap: 3,
          alignItems: 'center',
          fontSize: '0.83rem',
          color: theme.palette.text.secondary,
        }}
      >
        <Box>
          <Box component="strong" sx={{ color: theme.palette.text.primary }}>
            {row.orderNo} · {row.customer}
          </Box>
        </Box>
        <Box>所属行业：{row.industry}</Box>
        <Box>负责区域：{row.region}</Box>
        <Box>客户经理：{row.owner}</Box>
        <Box className="font-mono-tabular">订单明细：{row.itemsCount} 项</Box>
      </Box>
    ),
    [theme.palette.text.primary, theme.palette.text.secondary],
  );

  return (
    <DocPageShell
      routeId="data-grid"
      title="DataGridPro 数据表格"
      description="对齐 MUI X DataGrid Pro / Premium 交互范式的企业级数据表格，底层由 TanStack Table v9 驱动，具备排序筛选、行内编辑校验、列固定、主从明细、树形/分组聚合、透视表、虚拟滚动与原生 Excel/CSV 导出能力。"
      importStatement="import { DataGridPro, GridActionsCellItem, useGridApiRef } from 'mui-pro-kit/data-grid';"
      headerAction={
        <Button
          variant="contained"
          size="small"
          startIcon={<PlayArrowOutlinedIcon sx={{ fontSize: 17 }} />}
          onClick={() => onNavigate('workbench')}
        >
          打开 64 行全功能演练场
        </Button>
      }
      toc={TOC}
      onNavigate={onNavigate}
    >
      {contextHolder}

      {/* Demo 1 */}
      <DemoCard
        id="demo-dg-basic"
        title="基础表格与排序分页"
        description={
          <>
            通过 <code>rows</code> 和 <code>columns</code> 快速渲染企业表格，内置快捷搜索、多列排序（按住 <code>Shift</code> 点击列头）、列宽拖拽、密度切换与分页控制。
          </>
        }
        code={BASIC_CODE}
        previewPadding={2}
      >
        <DataGridPro<DemoOrder>
          rows={SAMPLE_ORDERS}
          columns={basicColumns}
          height={408}
          pageSizeOptions={BASIC_PAGE_SIZE_OPTIONS}
          initialState={BASIC_INITIAL_STATE}
          slotProps={BASIC_SLOT_PROPS}
        />
      </DemoCard>

      {/* Demo 2 */}
      <DemoCard
        id="demo-dg-edit"
        title="行内编辑、校验与撤销重做"
        description={
          <>
            在列配置中声明 <code>editable: true</code> 并传入 <code>processRowUpdate</code> 即可提交修改。尝试双击「金额」输入负数触发 <code>preProcessEditCellProps</code> 校验，或启用 <code>cellSelection</code> 后用 <code>Ctrl+Z / Ctrl+Y</code> 撤销重做。
          </>
        }
        code={EDIT_CODE}
        previewPadding={2}
        onReset={() => setEditRows(SAMPLE_ORDERS.map((r) => ({ ...r })))}
        extraActions={
          <Stack direction="row" spacing={0.5} sx={{ mr: 0.75 }}>
            {(['cell', 'row'] as const).map((m) => (
              <Button
                key={m}
                size="small"
                variant={editMode === m ? 'contained' : 'outlined'}
                onClick={() => setEditMode(m)}
                sx={{ minWidth: 0, px: 1.25, py: 0.25, fontSize: '0.74rem' }}
              >
                {m === 'cell' ? '单元格编辑' : '整行编辑'}
              </Button>
            ))}
          </Stack>
        }
      >
        <DataGridPro<DemoOrder>
          rows={editRows}
          columns={editColumns}
          height={355}
          editMode={editMode}
          cellSelection
          hideFooterPagination
          processRowUpdate={(newRow) => {
            if (newRow.amount < 0) {
              throw new Error('金额不能为负数');
            }
            setEditRows((prev) =>
              prev.map((r) => (r.id === newRow.id ? newRow : r)),
            );
            messageApi.success(`已保存 ${newRow.orderNo} 的修改`);
            return newRow;
          }}
          onProcessRowUpdateError={(err) => {
            messageApi.error(err instanceof Error ? err.message : '保存失败');
          }}
        />
      </DemoCard>

      {/* Demo 3 */}
      <DemoCard
        id="demo-dg-pin-actions"
        title="列固定阴影、批量勾选与操作列"
        description={
          <>
            通过 <code>initialState.pinnedColumns</code> 左右固定关键列，横向滚动时自动渲染 <code>border-and-shadow</code> 滚动阴影；操作列使用 <code>type: &apos;actions&apos;</code> 配合 <code>&lt;GridActionsCellItem showInMenu /&gt;</code> 惰性挂载二级菜单。
          </>
        }
        code={PIN_ACTIONS_CODE}
        previewPadding={2}
        onReset={() => setPinRows(SAMPLE_ORDERS.map((r) => ({ ...r })))}
      >
        <DataGridPro<DemoOrder>
          rows={pinRows}
          columns={pinColumns}
          height={340}
          checkboxSelection
          showToolbar={false}
          hideFooterPagination
          pinnedColumnsSectionSeparator="border-and-shadow"
          initialState={{
            pinnedColumns: { left: ['orderNo'], right: ['actions'] },
          }}
          onDeleteSelectedRows={(ids) => {
            setPinRows((prev) => prev.filter((r) => !ids.includes(r.id)));
            messageApi.warning(`已批量删除 ${ids.length} 条记录`);
          }}
        />
      </DemoCard>

      {/* Demo 4 */}
      <DemoCard
        id="demo-dg-detail"
        title="主从明细展开（Master-Detail）与列头筛选行"
        description={
          <>
            传入 <code>getDetailPanelContent</code> 自动注入可固定展开列，明细容器视口宽度粘性居中不随横向滚动漂移；开启 <code>headerFilters</code> 可在每列下方直接输入筛选条件并切换操作符。
          </>
        }
        code={DETAIL_HEADER_FILTER_CODE}
        previewPadding={2}
      >
        <DataGridPro<DemoOrder>
          rows={SAMPLE_ORDERS}
          columns={basicColumns}
          height={390}
          headerFilters
          showToolbar={false}
          hideFooter
          getDetailPanelContent={renderDetailPanel}
          getDetailPanelHeight={() => 'auto'}
          keepDetailContentMounted
        />
      </DemoCard>

      {/* Demo 5 */}
      <DemoCard
        id="demo-dg-hierarchy"
        title="树形数据、行分组与聚合汇总"
        description={
          <>
            内置无头层级引擎支持按字段多级行分组（<code>rowGroupingModel</code>）配底部与分组聚合（<code>aggregationModel</code>），也支持基于路径的树形数据（<code>treeData</code> + <code>getTreeDataPath</code>）。点击右侧按钮即时切换两种模式。
          </>
        }
        code={HIERARCHY_CODE}
        previewPadding={2}
        extraActions={
          <Stack direction="row" spacing={0.5} sx={{ mr: 0.75 }}>
            <Button
              size="small"
              variant={hierarchyMode === 'grouping' ? 'contained' : 'outlined'}
              onClick={() => setHierarchyMode('grouping')}
              sx={{ minWidth: 0, px: 1.25, py: 0.25, fontSize: '0.74rem' }}
            >
              行分组 + 聚合
            </Button>
            <Button
              size="small"
              variant={hierarchyMode === 'tree' ? 'contained' : 'outlined'}
              onClick={() => setHierarchyMode('tree')}
              sx={{ minWidth: 0, px: 1.25, py: 0.25, fontSize: '0.74rem' }}
            >
              树形数据
            </Button>
          </Stack>
        }
      >
        {hierarchyMode === 'grouping' ? (
          <DataGridPro<DemoOrder>
            key="grouping"
            rows={SAMPLE_ORDERS}
            columns={hierarchyColumns}
            height={380}
            showToolbar={false}
            hideFooter
            rowGroupingModel={DEMO_ROW_GROUPING_MODEL}
            aggregationModel={DEMO_AGGREGATION_MODEL}
            defaultGroupingExpansionDepth={1}
          />
        ) : (
          <DataGridPro<DemoOrder>
            key="tree"
            rows={SAMPLE_ORDERS}
            columns={hierarchyColumns}
            height={380}
            showToolbar={false}
            hideFooter
            treeData
            getTreeDataPath={getDemoOrderTreePath}
            groupingColDef={DEMO_TREE_GROUPING_COL_DEF}
            defaultGroupingExpansionDepth={1}
          />
        )}
      </DemoCard>

      {/* Demo 6 */}
      <DemoCard
        id="demo-dg-external"
        title="外部工具栏与 apiRef 命令式控制"
        description={
          <>
            当业务页面希望自行设计顶部操作区时，设置 <code>showToolbar=&#123;false&#125;</code> 隐藏内置工具栏，并通过 <code>useGridApiRef()</code> 将外部搜索框、筛选面板、列管理面板与导出按钮直接接入表格实例。
          </>
        }
        code={EXTERNAL_API_CODE}
        previewPadding={2}
      >
        <Stack direction="row" spacing={1} useFlexGap sx={{ mb: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
          <TextField
            size="small"
            value={externalSearch}
            placeholder="外部搜索订单..."
            onChange={(e) => {
              const next = e.target.value;
              setExternalSearch(next);
              externalApiRef.current?.setQuickFilterValues(
                parseQuickFilterInput(next),
              );
            }}
            sx={{ width: 210 }}
          />
          <Button
            size="small"
            variant="outlined"
            startIcon={<FilterListIcon sx={{ fontSize: 16 }} />}
            onClick={(e) =>
              externalApiRef.current?.showFilterPanel(undefined, e.currentTarget)
            }
          >
            筛选条件
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<ViewColumnIcon sx={{ fontSize: 16 }} />}
            onClick={(e) =>
              externalApiRef.current?.showColumnsPanel(e.currentTarget)
            }
          >
            列管理
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<SaveAltIcon sx={{ fontSize: 16 }} />}
            onClick={() => {
              externalApiRef.current?.exportDataAsCsv({ fileName: 'demo-orders' });
              messageApi.success('已触发 CSV 导出');
            }}
          >
            导出 CSV
          </Button>
        </Stack>

        <DataGridPro<DemoOrder>
          apiRef={externalApiRef}
          rows={SAMPLE_ORDERS}
          columns={basicColumns}
          height={330}
          showToolbar={false}
          hideFooterPagination
          sidebarPanel={externalSidebar}
          onSidebarPanelChange={setExternalSidebar}
        />
      </DemoCard>

      {/* Critical Engineering Rules */}
      <Box component="section" id="dg-rules" className="docs-anchor-target">
        <Typography component="h2" sx={{ fontSize: '1.25rem', fontWeight: 700, mb: 1.5 }}>
          核心开发约束
        </Typography>
        <DocCallout severity="warning" title="生产接入前请确认以下性能与数据契约">
          <Box component="ul" sx={{ m: 0, pl: 2.25, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
            <li>
              每行必须有唯一 <code>id</code> 字段，否则需传入 <code>getRowId</code>；请用 <code>useMemo</code> / <code>useCallback</code> 稳定 <code>columns</code>、<code>dataSource</code>、<code>processRowUpdate</code> 与 <code>getActions</code> 引用。
            </li>
            <li>
              <code>editable: true</code> 需搭配 <code>processRowUpdate</code>（或 <code>dataSource.updateRow</code>）才会持久化单元格编辑、剪贴板粘贴、拖拽填充及撤销/重做。
            </li>
            <li>
              当数据超过百行或开启虚拟滚动时，<code>renderCell</code> 中请使用原生 HTML 元素（<code>&lt;span&gt;</code>、<code>&lt;div&gt;</code>）与静态样式，避免在每个单元格内渲染 MUI <code>&lt;Box sx&gt;</code> 或 <code>&lt;Tooltip&gt;</code>。
            </li>
            <li>
              需要体验 10,000 行虚拟滚动、服务端数据源懒加载、透视表（Pivot）、图表联动与状态检视器，可直接前往{' '}
              <Button
                size="small"
                variant="text"
                onClick={() => onNavigate('workbench')}
                sx={{ p: 0, minWidth: 0, verticalAlign: 'baseline', fontSize: 'inherit' }}
              >
                企业订单全功能演练场
              </Button>
              。
            </li>
          </Box>
        </DocCallout>
      </Box>

      {/* Complete API Reference */}
      <Box component="section" id="dg-api" className="docs-anchor-target">
        <Typography component="h2" sx={{ fontSize: '1.25rem', fontWeight: 700, mb: 1.25 }}>
          API 参考
        </Typography>
        <Tabs
          value={apiTab}
          onChange={(_, val) => setApiTab(val)}
          sx={{ mb: 1, borderBottom: `1px solid ${theme.palette.divider}` }}
        >
          <Tab value="props" label="DataGridProProps" sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab value="coldef" label="GridColDef 列配置" sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab value="apiref" label="apiRef 命令方法" sx={{ textTransform: 'none', fontWeight: 600 }} />
        </Tabs>

        {apiTab === 'props' && <ApiTable rows={CORE_API_ROWS} />}
        {apiTab === 'coldef' && <ApiTable rows={COLDEF_API_ROWS} />}
        {apiTab === 'apiref' && (
          <ApiTable
            rows={APIREF_ROWS}
            firstColumnLabel="方法"
            hideDefaultColumn
          />
        )}
      </Box>
    </DocPageShell>
  );
};
