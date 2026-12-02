import React, { useMemo, useRef, useState } from 'react';
import {
  Box,
  Button,
  FormControlLabel,
  InputAdornment,
  Paper,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import SearchIcon from '@mui/icons-material/Search';
import CloudQueueIcon from '@mui/icons-material/CloudQueue';
import DnsOutlinedIcon from '@mui/icons-material/DnsOutlined';
import StorageOutlinedIcon from '@mui/icons-material/StorageOutlined';
import TerminalOutlinedIcon from '@mui/icons-material/TerminalOutlined';
import AddBoxOutlinedIcon from '@mui/icons-material/AddBoxOutlined';
import IndeterminateCheckBoxOutlinedIcon from '@mui/icons-material/IndeterminateCheckBoxOutlined';
import {
  Tree,
  applyTreeDrop,
  searchTreeNodes,
  updateTreeChildren,
  type TreeCheckedKeysObject,
  type TreeDataNode,
  type TreeKey,
  type TreeRef,
} from '../../components/Tree';
import { DocPageShell, type TocItem } from '../components/DocPageShell';
import { DemoCard } from '../components/DemoCard';
import { DocCallout } from '../components/DocCallout';
import { ApiTable, type ApiRow } from '../components/ApiTable';
import type { DocsRouteId } from '../navigation';

interface TreeDocsPageProps {
  onNavigate: (routeId: DocsRouteId) => void;
}

const TOC: TocItem[] = [
  { id: 'tree-basic', label: '基础与勾选级联' },
  { id: 'tree-controlled', label: '受控状态与 checkStrictly' },
  { id: 'tree-search', label: '关键字检索与高亮' },
  { id: 'tree-async', label: '异步懒加载 loadData' },
  { id: 'tree-draggable', label: '拖拽排序与嵌套' },
  { id: 'tree-line-icon', label: '连接线与自定义图标' },
  { id: 'tree-directory', label: 'DirectoryTree 目录树' },
  { id: 'tree-virtual', label: '万级节点虚拟滚动' },
  { id: 'tree-api', label: 'API 参考' },
];

const BASIC_TREE_DATA: TreeDataNode[] = [
  {
    key: '0-0',
    title: '平台基础设施',
    children: [
      {
        key: '0-0-0',
        title: '身份与访问控制',
        children: [
          { key: '0-0-0-0', title: '单点登录网关 (SSO)' },
          { key: '0-0-0-1', title: '系统保留策略', disableCheckbox: true },
        ],
      },
      {
        key: '0-0-1',
        title: '观测与日志中心',
        children: [
          { key: '0-0-1-0', title: '链路追踪 (Tracing)' },
          { key: '0-0-1-1', title: '告警路由规则' },
        ],
      },
      {
        key: '0-0-2',
        title: '历史归档模块（禁用）',
        disabled: true,
      },
    ],
  },
  {
    key: '0-1',
    title: '业务中台服务',
    children: [
      { key: '0-1-0', title: '订单履约引擎' },
      { key: '0-1-1', title: '结算与对账中心' },
    ],
  },
];

const SEARCH_TREE_DATA: TreeDataNode[] = [
  {
    key: 'cloud',
    title: '多云部署拓扑',
    children: [
      {
        key: 'cn-east',
        title: '华东区（上海 / 杭州）',
        children: [
          { key: 'sh-k8s', title: 'sh-prod-k8s-01 主集群' },
          { key: 'hz-db', title: 'hz-postgres-replica 灾备库' },
        ],
      },
      {
        key: 'cn-north',
        title: '华北区（北京）',
        children: [
          { key: 'bj-edge', title: 'bj-edge-gateway 边缘节点' },
          { key: 'bj-cache', title: 'bj-redis-cluster 缓存层' },
        ],
      },
      {
        key: 'ap-sg',
        title: '新加坡海外可用区',
        children: [
          { key: 'sg-cdn', title: 'sg-cdn-ingress 国际入口' },
          { key: 'sg-k8s', title: 'sg-prod-k8s-02 海外集群' },
        ],
      },
    ],
  },
];

const INITIAL_DRAG_DATA: TreeDataNode[] = [
  {
    key: 'sprint-1',
    title: 'Q3 核心里程碑',
    children: [
      { key: 'task-1', title: '完善 MUI Tree 虚拟滚动内核' },
      { key: 'task-2', title: '接入 WAI-ARIA 键盘无障碍规范' },
      { key: 'task-3', title: '输出 Tree.DirectoryTree 目录树' },
    ],
  },
  {
    key: 'sprint-2',
    title: '待排期需求池',
    children: [
      { key: 'task-4', title: '远程异步节点分页加载' },
      { key: 'task-5', title: '节点右键上下文操作菜单' },
    ],
  },
];

const DIRECTORY_DATA: TreeDataNode[] = [
  {
    key: 'src',
    title: 'src',
    children: [
      {
        key: 'src-components',
        title: 'components',
        children: [
          { key: 'tree-tsx', title: 'Tree.tsx', isLeaf: true },
          { key: 'tree-row', title: 'TreeNodeRow.tsx', isLeaf: true },
          { key: 'tree-types', title: 'types.ts', isLeaf: true },
        ],
      },
      {
        key: 'src-core',
        title: 'core',
        children: [
          { key: 'tree-core', title: 'treeCore.ts', isLeaf: true },
          { key: 'tree-test', title: 'treeCore.test.ts', isLeaf: true },
        ],
      },
    ],
  },
  {
    key: 'docs',
    title: 'docs',
    children: [
      { key: 'doc-tree', title: 'tree.md', isLeaf: true },
      { key: 'doc-select', title: 'select.md', isLeaf: true },
    ],
  },
];

const INITIAL_ASYNC_DATA: TreeDataNode[] = [
  { key: 'az-shanghai', title: '华东可用区 (点击展开加载集群)' },
  { key: 'az-beijing', title: '华北可用区 (点击展开加载集群)' },
  { key: 'az-static', title: '本地静态节点 (isLeaf)', isLeaf: true },
];

function buildLargeTree(branchCount = 100, leavesPerBranch = 100): TreeDataNode[] {
  return Array.from({ length: branchCount }, (_, bIdx) => ({
    key: `cluster-${bIdx}`,
    title: `计算分区 Cluster-${String(bIdx + 1).padStart(3, '0')}`,
    children: Array.from({ length: leavesPerBranch }, (_, lIdx) => ({
      key: `cluster-${bIdx}-pod-${lIdx}`,
      title: `Worker Pod #${bIdx * leavesPerBranch + lIdx + 1}`,
      isLeaf: true,
    })),
  }));
}

const BASIC_CODE = `import { Tree, type TreeDataNode } from 'mui-pro-kit/tree';

const treeData: TreeDataNode[] = [
  {
    key: '0-0',
    title: '平台基础设施',
    children: [
      {
        key: '0-0-0',
        title: '身份与访问控制',
        children: [
          { key: '0-0-0-0', title: '单点登录网关 (SSO)' },
          { key: '0-0-0-1', title: '系统保留策略', disableCheckbox: true },
        ],
      },
    ],
  },
];

<Tree
  checkable
  defaultExpandedKeys={['0-0', '0-0-0']}
  defaultCheckedKeys={['0-0-0-0']}
  treeData={treeData}
/>`;

const SEARCH_CODE = `import { useMemo, useState } from 'react';
import { Tree, searchTreeNodes } from 'mui-pro-kit/tree';

const [query, setQuery] = useState('');
const [expandedKeys, setExpandedKeys] = useState<TreeKey[]>(['cloud']);
const { matchedKeys } = useMemo(() => searchTreeNodes(treeData, query), [query]);

<Tree
  treeData={treeData}
  expandedKeys={expandedKeys}
  autoExpandParent
  onExpand={(keys) => setExpandedKeys(keys)}
  filterTreeNode={(node) => matchedKeys.includes(node.key)}
/>`;

const ASYNC_CODE = `import { Tree, updateTreeChildren } from 'mui-pro-kit/tree';

const handleLoadData = async (node: EventDataNode) => {
  await new Promise((resolve) => setTimeout(resolve, 650));
  setTreeData((prev) =>
    updateTreeChildren(prev, node.key, [
      { key: \`\${node.key}-1\`, title: '节点组 A', isLeaf: true },
      { key: \`\${node.key}-2\`, title: '节点组 B', isLeaf: true },
    ]),
  );
};

<Tree treeData={treeData} loadData={handleLoadData} />`;

const DRAG_CODE = `import { Tree, applyTreeDrop } from 'mui-pro-kit/tree';

<Tree
  draggable
  blockNode
  defaultExpandAll
  treeData={treeData}
  onDrop={(info) => {
    setTreeData((prev) =>
      applyTreeDrop(prev, {
        dragKey: info.dragNode.key,
        dropKey: info.node.key,
        dropPosition: info.relativeDropPosition,
      }),
    );
  }}
/>`;

const DIRECTORY_CODE = `import { Tree } from 'mui-pro-kit/tree';

<Tree.DirectoryTree
  multiple
  defaultExpandAll
  treeData={directoryData}
/>`;

const VIRTUAL_CODE = `import { useRef } from 'react';
import { Tree, type TreeRef } from 'mui-pro-kit/tree';

const treeRef = useRef<TreeRef>(null);

<Tree
  ref={treeRef}
  treeData={tenThousandNodes}
  defaultExpandAll
  height={306}
  itemHeight={34}
  checkable
  blockNode
/>`;

const TREE_PROPS_ROWS: ApiRow[] = [
  { name: 'treeData', description: '树形结构数据源', type: 'TreeDataNode[]', defaultValue: '[]' },
  { name: 'fieldNames', description: '自定义 key / title / children 字段映射', type: '{ key?, title?, children? }', defaultValue: "{ key: 'key', title: 'title', children: 'children' }" },
  { name: 'checkable', description: '在节点前渲染 MUI Checkbox 复选框', type: 'boolean', defaultValue: 'false' },
  { name: 'checkStrictly', description: '受控勾选时解除父子节点关联', type: 'boolean', defaultValue: 'false' },
  { name: 'checkedKeys / defaultCheckedKeys', description: '受控 / 默认勾选的节点 key 集合', type: 'TreeKey[] | { checked, halfChecked }', defaultValue: '—' },
  { name: 'expandedKeys / defaultExpandedKeys', description: '受控 / 默认展开的节点 key 集合', type: 'TreeKey[]', defaultValue: '—' },
  { name: 'defaultExpandAll / autoExpandParent', description: '默认展开全部节点 / 自动展开父级节点', type: 'boolean', defaultValue: 'false / true' },
  { name: 'selectedKeys / defaultSelectedKeys', description: '受控 / 默认选中的节点 key 集合', type: 'TreeKey[]', defaultValue: '—' },
  { name: 'selectable / multiple', description: '是否允许选中 / 是否支持多选', type: 'boolean', defaultValue: 'true / false' },
  { name: 'blockNode', description: '节点选中态是否铺满整行宽度', type: 'boolean', defaultValue: 'false' },
  { name: 'showIcon / icon', description: '是否展示节点图标与自定义图标渲染', type: 'boolean / ReactNode | fn', defaultValue: 'false' },
  { name: 'showLine', description: '是否展示层级引导线及自定义叶子节点图标', type: 'boolean | { showLeafIcon? }', defaultValue: 'false' },
  { name: 'switcherIcon', description: '自定义展开/折叠箭头图标', type: 'ReactNode | (props) => ReactNode', defaultValue: 'KeyboardArrowRightIcon' },
  { name: 'titleRender', description: '自定义节点标题渲染函数', type: '(nodeData) => ReactNode', defaultValue: '—' },
  { name: 'filterTreeNode', description: '按条件高亮匹配的树节点', type: '(node) => boolean', defaultValue: '—' },
  { name: 'loadData / loadedKeys / onLoad', description: '异步按需加载子节点与加载完成回调', type: '(node) => Promise<void>', defaultValue: '—' },
  { name: 'draggable / allowDrop / onDrop', description: '拖拽排序开关、放置守卫与落点回调', type: 'boolean | fn | { icon?, nodeDraggable? }', defaultValue: 'false' },
  { name: 'height / virtual / itemHeight', description: '设置固定视口高度后自动启用虚拟滚动', type: 'number / boolean / number', defaultValue: 'virtual: true, itemHeight: 34' },
  { name: 'ref (TreeRef)', description: '命令式方法：scrollTo({ key, align }), focus, blur', type: 'Ref<TreeRef>', defaultValue: '—' },
];

const DIRECTORY_PROPS_ROWS: ApiRow[] = [
  { name: 'expandAction', description: '目录节点展开触发方式', type: "false | 'click' | 'doubleClick'", defaultValue: "'click'" },
  { name: 'multiple', description: '支持 Ctrl/Meta 切换多选与 Shift 连续范围选择', type: 'boolean', defaultValue: 'false' },
  { name: 'blockNode / showIcon', description: '默认启用整行高亮与 MUI 文件夹/文件图标', type: 'boolean', defaultValue: 'true / true' },
];

export const TreeDocsPage: React.FC<TreeDocsPageProps> = ({ onNavigate }) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  // Demo 1 state
  const [basicChecked, setBasicChecked] = useState<TreeKey[]>(['0-0-0-0']);
  const [basicSelected, setBasicSelected] = useState<TreeKey[]>(['0-0-1-0']);

  // Demo 2: Controlled + checkStrictly
  const [strictMode, setStrictMode] = useState(false);
  const [ctrlExpanded, setCtrlExpanded] = useState<TreeKey[]>(['0-0', '0-0-0', '0-1']);
  const [ctrlChecked, setCtrlChecked] = useState<TreeKey[] | TreeCheckedKeysObject>(['0-1-0']);

  // Demo 3: Search
  const [searchValue, setSearchValue] = useState('');
  const [searchExpanded, setSearchExpanded] = useState<TreeKey[]>(['cloud', 'cn-east']);
  const [searchAutoExpand, setSearchAutoExpand] = useState(true);
  const searchMatched = useMemo(
    () => searchTreeNodes(SEARCH_TREE_DATA, searchValue),
    [searchValue],
  );
  const searchMatchedSet = useMemo(
    () => new Set<TreeKey>(searchMatched.matchedKeys),
    [searchMatched.matchedKeys],
  );

  // Demo 4: Async loadData
  const [asyncData, setAsyncData] = useState<TreeDataNode[]>(INITIAL_ASYNC_DATA);
  const [asyncResetKey, setAsyncResetKey] = useState(0);
  const handleLoadData = async (node: { key: TreeKey; title?: unknown }) => {
    await new Promise((resolve) => setTimeout(resolve, 600));
    const prefix = String(node.key);
    setAsyncData((prev) =>
      updateTreeChildren(prev, node.key, [
        { key: `${prefix}-k8s-a`, title: `${prefix}-k8s-01 (运行中)`, isLeaf: true },
        { key: `${prefix}-k8s-b`, title: `${prefix}-k8s-02 (运行中)`, isLeaf: true },
        { key: `${prefix}-sub`, title: `${prefix}-边缘子网 (可继续展开)` },
      ]),
    );
  };

  // Demo 5: Draggable
  const [dragData, setDragData] = useState<TreeDataNode[]>(INITIAL_DRAG_DATA);
  const [lastDropMsg, setLastDropMsg] = useState('拖拽任意任务行到目标行上方、中间或下方即可调整顺序或层级。');

  // Demo 6: ShowLine + Custom icons
  const [showLineToggle, setShowLineToggle] = useState(true);
  const [showLeafIconToggle, setShowLeafIconToggle] = useState(true);

  // Demo 7: DirectoryTree
  const [dirSelected, setDirSelected] = useState<TreeKey[]>(['tree-tsx']);

  // Demo 8: 10,000-node Virtual Scrolling
  const virtualData = useMemo(() => buildLargeTree(100, 100), []);
  const virtualTreeRef = useRef<TreeRef>(null);

  const highlightSearchTitle = (node: TreeDataNode) => {
    const text = String(node.title ?? '');
    const q = searchValue.trim();
    if (!q) return text;
    const idx = text.toLowerCase().indexOf(q.toLowerCase());
    if (idx === -1) return text;
    const before = text.slice(0, idx);
    const match = text.slice(idx, idx + q.length);
    const after = text.slice(idx + q.length);
    return (
      <>
        {before}
        <Box
          component="mark"
          sx={{
            bgcolor: alpha(theme.palette.warning.main, isDark ? 0.35 : 0.3),
            color: 'inherit',
            px: 0.25,
            borderRadius: 0.5,
          }}
        >
          {match}
        </Box>
        {after}
      </>
    );
  };

  return (
    <DocPageShell
      routeId="tree"
      title="Tree 树形控件"
      description="对齐 Ant Design Tree 与 Tree.DirectoryTree 完整能力，采用原生 Material UI 视觉语言、静态 styled 渲染引擎与无头 treeCore 纯函数算法。支持级联/严格勾选、异步加载、关键字检索、拖拽排序与万级节点虚拟滚动。"
      toc={TOC}
      onNavigate={onNavigate}
    >
      <DocCallout title="原生 Material UI 视觉 + 零运行时样式开销" severity="info">
        所有树节点行均基于 MUI 主题 Token（<code>theme.palette.action.hover</code>、
        <code>primary.main</code>、<code>divider</code>）与静态 <code>styled</code>{' '}
        组件构建，直接使用 MUI <code>Checkbox</code>、<code>CircularProgress</code> 与 Material
        Icons；滚动与键盘导航期间不会向 <code>&lt;head&gt;</code> 注入新的 Emotion 样式标签。
      </DocCallout>

      {/* 1. Basic & Checkable */}
      <DemoCard
        id="tree-basic"
        title="基础用法与级联勾选"
        description="启用 checkable 后，勾选或取消子节点会自动计算父级全选/半选（indeterminate）状态，并自动跳过 disabled 与 disableCheckbox 节点。"
        code={BASIC_CODE}
      >
        <Stack spacing={1.5}>
          <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 1.5 }}>
            <Tree
              aria-label="基础树示例"
              checkable
              defaultExpandedKeys={['0-0', '0-0-0', '0-0-1']}
              checkedKeys={basicChecked}
              selectedKeys={basicSelected}
              treeData={BASIC_TREE_DATA}
              onCheck={(keys) =>
                setBasicChecked(Array.isArray(keys) ? keys : keys.checked)
              }
              onSelect={(keys) => setBasicSelected(keys)}
            />
          </Paper>
          <Typography
            variant="caption"
            color="text.secondary"
            className="font-mono-tabular"
          >
            已勾选 ({basicChecked.length}): {basicChecked.join(', ') || '无'} · 已选中:{' '}
            {basicSelected.join(', ') || '无'}
          </Typography>
        </Stack>
      </DemoCard>

      {/* 2. Controlled + checkStrictly */}
      <DemoCard
        id="tree-controlled"
        title="受控展开与 checkStrictly 父子解耦"
        description="支持完全受控的 expandedKeys 与 checkedKeys；开启 checkStrictly 后，父子节点复选框互不影响。"
        code={`<Tree
  checkable
  checkStrictly={strictMode}
  expandedKeys={expandedKeys}
  checkedKeys={checkedKeys}
  onExpand={setExpandedKeys}
  onCheck={setCheckedKeys}
  treeData={treeData}
/>`}
      >
        <Stack spacing={1.5}>
          <Stack
            direction="row"
            spacing={1.5}
            useFlexGap
            sx={{ alignItems: 'center', flexWrap: 'wrap' }}
          >
            <FormControlLabel
              control={
                <Switch
                  size="small"
                  checked={strictMode}
                  onChange={(e) => {
                    const next = e.target.checked;
                    setStrictMode(next);
                    setCtrlChecked((prev) => {
                      const arr = Array.isArray(prev) ? prev : prev.checked;
                      return next ? { checked: arr, halfChecked: [] } : arr;
                    });
                  }}
                />
              }
              label={<Typography variant="body2">checkStrictly 独立勾选</Typography>}
            />
            <Button
              size="small"
              variant="outlined"
              onClick={() => setCtrlExpanded(['0-0', '0-0-0', '0-0-1', '0-1'])}
            >
              全部展开
            </Button>
            <Button size="small" variant="outlined" onClick={() => setCtrlExpanded([])}>
              全部收起
            </Button>
          </Stack>

          <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 1.5 }}>
            <Tree
              checkable
              checkStrictly={strictMode}
              blockNode
              expandedKeys={ctrlExpanded}
              autoExpandParent={false}
              checkedKeys={ctrlChecked}
              treeData={BASIC_TREE_DATA}
              onExpand={(keys) => setCtrlExpanded(keys)}
              onCheck={(keys) => setCtrlChecked(keys)}
            />
          </Paper>
        </Stack>
      </DemoCard>

      {/* 3. Searchable Tree */}
      <DemoCard
        id="tree-search"
        title="关键字检索与路径自动展开"
        description="配合导出的 searchTreeNodes 纯函数工具、filterTreeNode 与 titleRender，即可实现实时搜索、匹配项高亮与祖先路径自动展开。"
        code={SEARCH_CODE}
      >
        <Stack spacing={1.5}>
          <TextField
            size="small"
            placeholder="尝试搜索 k8s、redis 或 新加坡..."
            value={searchValue}
            onChange={(e) => {
              const val = e.target.value;
              setSearchValue(val);
              if (val.trim()) {
                const res = searchTreeNodes(SEARCH_TREE_DATA, val);
                setSearchExpanded(res.expandedKeys);
                setSearchAutoExpand(true);
              }
            }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" color="action" />
                  </InputAdornment>
                ),
              },
            }}
            sx={{ maxWidth: 360 }}
          />
          <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 1.5 }}>
            <Tree
              blockNode
              treeData={SEARCH_TREE_DATA}
              expandedKeys={searchExpanded}
              autoExpandParent={searchAutoExpand}
              onExpand={(keys) => {
                setSearchExpanded(keys);
                setSearchAutoExpand(false);
              }}
              filterTreeNode={(node) => searchMatchedSet.has(node.key)}
              titleRender={highlightSearchTitle}
            />
          </Paper>
        </Stack>
      </DemoCard>

      {/* 4. Async loadData */}
      <DemoCard
        id="tree-async"
        title="异步懒加载 (loadData)"
        description="点击展开无子节点的非叶子节点时自动触发 loadData，并在箭头位展示 MUI CircularProgress；搭配 updateTreeChildren 不可变写入子节点。"
        code={ASYNC_CODE}
      >
        <Stack spacing={1.5}>
          <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
            <Button
              size="small"
              onClick={() => {
                setAsyncData(INITIAL_ASYNC_DATA);
                setAsyncResetKey((k) => k + 1);
              }}
            >
              重置异步树
            </Button>
          </Stack>
          <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 1.5 }}>
            <Tree
              key={asyncResetKey}
              blockNode
              treeData={asyncData}
              loadData={handleLoadData}
            />
          </Paper>
        </Stack>
      </DemoCard>

      {/* 5. Draggable */}
      <DemoCard
        id="tree-draggable"
        title="拖拽排序与层级重排 (draggable)"
        description="支持拖放至节点上方（-1）、内部成为子节点（0）或下方（1），自动拦截向自身/后代节点的循环拖放，并提供 applyTreeDrop 一行完成不可变重排。"
        code={DRAG_CODE}
      >
        <Stack spacing={1.5}>
          <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 1.5 }}>
            <Tree
              draggable
              blockNode
              defaultExpandAll
              treeData={dragData}
              onDrop={(info) => {
                setDragData((prev) =>
                  applyTreeDrop(prev, {
                    dragKey: info.dragNode.key,
                    dropKey: info.node.key,
                    dropPosition: info.relativeDropPosition,
                  }),
                );
                const where =
                  info.relativeDropPosition === -1
                    ? '上方'
                    : info.relativeDropPosition === 1
                      ? '下方'
                      : '内部';
                setLastDropMsg(
                  `已将「${String(info.dragNode.title)}」移动到「${String(info.node.title)}」${where}。`,
                );
              }}
            />
          </Paper>
          <Stack
            direction="row"
            sx={{ justifyContent: 'space-between', alignItems: 'center' }}
          >
            <Typography variant="caption" color="text.secondary">
              {lastDropMsg}
            </Typography>
            <Button size="small" onClick={() => setDragData(INITIAL_DRAG_DATA)}>
              恢复默认顺序
            </Button>
          </Stack>
        </Stack>
      </DemoCard>

      {/* 6. ShowLine & Custom Icons */}
      <DemoCard
        id="tree-line-icon"
        title="连接引导线与自定义图标"
        description="开启 showLine 展示基于 MUI divider 的层级引导线；可通过 showIcon、icon 与 switcherIcon 自定义全部或单个节点的图标。"
        code={`<Tree
  showLine={{ showLeafIcon: true }}
  showIcon
  switcherIcon={({ expanded }) =>
    expanded ? <IndeterminateCheckBoxOutlinedIcon fontSize="small" /> : <AddBoxOutlinedIcon fontSize="small" />
  }
  treeData={treeData}
/>`}
      >
        <Stack spacing={1.5}>
          <Stack direction="row" spacing={2}>
            <FormControlLabel
              control={
                <Switch
                  size="small"
                  checked={showLineToggle}
                  onChange={(e) => setShowLineToggle(e.target.checked)}
                />
              }
              label={<Typography variant="body2">showLine</Typography>}
            />
            <FormControlLabel
              control={
                <Switch
                  size="small"
                  checked={showLeafIconToggle}
                  disabled={!showLineToggle}
                  onChange={(e) => setShowLeafIconToggle(e.target.checked)}
                />
              }
              label={<Typography variant="body2">showLeafIcon</Typography>}
            />
          </Stack>

          <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 1.5 }}>
            <Tree
              showLine={showLineToggle ? { showLeafIcon: showLeafIconToggle } : false}
              showIcon
              defaultExpandAll
              switcherIcon={({ expanded }) =>
                expanded ? (
                  <IndeterminateCheckBoxOutlinedIcon sx={{ fontSize: 16 }} />
                ) : (
                  <AddBoxOutlinedIcon sx={{ fontSize: 16 }} />
                )
              }
              icon={({ level, isLeaf }) => {
                if (level === 0) return <CloudQueueIcon fontSize="small" />;
                if (!isLeaf) return <DnsOutlinedIcon fontSize="small" />;
                return level === 2 ? (
                  <StorageOutlinedIcon fontSize="small" />
                ) : (
                  <TerminalOutlinedIcon fontSize="small" />
                );
              }}
              treeData={SEARCH_TREE_DATA}
            />
          </Paper>
        </Stack>
      </DemoCard>

      {/* 7. DirectoryTree */}
      <DemoCard
        id="tree-directory"
        title="DirectoryTree 目录树"
        description="内置 MUI 文件夹/文件图标与整行高亮；单击目录行即可选中并展开/收起，支持 multiple 模式下的 Ctrl/Meta 复选与 Shift 连续范围选择。"
        code={DIRECTORY_CODE}
      >
        <Stack spacing={1.5}>
          <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 1.5 }}>
            <Tree.DirectoryTree
              aria-label="项目目录树"
              multiple
              defaultExpandAll
              selectedKeys={dirSelected}
              onSelect={(keys) => setDirSelected(keys)}
              treeData={DIRECTORY_DATA}
            />
          </Paper>
          <Typography
            variant="caption"
            color="text.secondary"
            className="font-mono-tabular"
          >
            当前选中 ({dirSelected.length}): {dirSelected.join(', ') || '无'}（按住 Shift 或 Ctrl/Cmd 可多选）
          </Typography>
        </Stack>
      </DemoCard>

      {/* 8. Virtual Scroll 10,000 nodes */}
      <DemoCard
        id="tree-virtual"
        title="万级节点虚拟滚动 (10,100 节点)"
        description="传入固定 height 即可自动启用窗口化虚拟渲染，DOM 中仅挂载约 20 余行节点，并可通过 ref.scrollTo 精准定位至任意深层节点。"
        code={VIRTUAL_CODE}
      >
        <Stack spacing={1.5}>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <Button
              size="small"
              variant="outlined"
              onClick={() =>
                virtualTreeRef.current?.scrollTo({
                  key: 'cluster-0',
                  align: 'top',
                })
              }
            >
              回到顶部
            </Button>
            <Button
              size="small"
              variant="outlined"
              onClick={() =>
                virtualTreeRef.current?.scrollTo({
                  key: 'cluster-49-pod-50',
                  align: 'top',
                })
              }
            >
              定位到 #5,000 节点
            </Button>
            <Button
              size="small"
              variant="outlined"
              onClick={() =>
                virtualTreeRef.current?.scrollTo({
                  key: 'cluster-99-pod-99',
                  align: 'bottom',
                })
              }
            >
              跳转至末尾 (#10,000)
            </Button>
          </Stack>

          <Paper variant="outlined" sx={{ p: 1, borderRadius: 1.5 }}>
            <Tree
              ref={virtualTreeRef}
              aria-label="万级虚拟滚动树"
              treeData={virtualData}
              defaultExpandAll
              checkable
              blockNode
              height={306}
              itemHeight={34}
            />
          </Paper>
        </Stack>
      </DemoCard>

      {/* API Tables */}
      <Box component="section" id="tree-api" className="docs-anchor-target">
        <Typography component="h2" sx={{ fontSize: '1.25rem', fontWeight: 700, mb: 1.5 }}>
          API 参考
        </Typography>

        <Typography component="h3" sx={{ fontSize: '1rem', fontWeight: 700, mb: 1 }}>
          Tree Props
        </Typography>
        <ApiTable rows={TREE_PROPS_ROWS} />

        <Typography component="h3" sx={{ fontSize: '1rem', fontWeight: 700, mt: 3, mb: 1 }}>
          Tree.DirectoryTree 专属 Props
        </Typography>
        <ApiTable rows={DIRECTORY_PROPS_ROWS} />
      </Box>
    </DocPageShell>
  );
};
