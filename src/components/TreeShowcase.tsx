import React, { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Divider,
  FormControlLabel,
  InputAdornment,
  Paper,
  Slider,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import SearchIcon from '@mui/icons-material/Search';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined';
import InsertDriveFileOutlinedIcon from '@mui/icons-material/InsertDriveFileOutlined';
import {
  Tree,
  applyTreeDrop,
  searchTreeNodes,
  type TreeCheckedKeysObject,
  type TreeDataNode,
  type TreeKey,
} from './Tree';

const INITIAL_LAB_TREE: TreeDataNode[] = [
  {
    key: 'corp',
    title: '星云科技集团',
    children: [
      {
        key: 'rd',
        title: '研发中心',
        children: [
          {
            key: 'fe',
            title: '前端架构组',
            children: [
              { key: 'fe-kit', title: 'MUI 组件库团队' },
              { key: 'fe-perf', title: '性能优化专项' },
            ],
          },
          {
            key: 'be',
            title: '云原生后端组',
            children: [
              { key: 'be-gw', title: 'API 网关服务' },
              { key: 'be-auth', title: '权限中心（禁用勾选）', disableCheckbox: true },
            ],
          },
          {
            key: 'qa',
            title: '质量保障部（整行禁用）',
            disabled: true,
          },
        ],
      },
      {
        key: 'product',
        title: '产品设计中心',
        children: [
          { key: 'pd-ux', title: '交互设计规范' },
          { key: 'pd-research', title: '用户洞察研究' },
        ],
      },
      {
        key: 'ops',
        title: '运维与安全部',
        children: [
          { key: 'ops-sre', title: 'SRE 稳定性保障' },
          { key: 'ops-sec', title: '零信任安全审计' },
        ],
      },
    ],
  },
];

export const TreeShowcase: React.FC = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const borderColor = theme.palette.divider;

  const [treeData, setTreeData] = useState<TreeDataNode[]>(INITIAL_LAB_TREE);
  const [directoryMode, setDirectoryMode] = useState(false);
  const [checkable, setCheckable] = useState(true);
  const [checkStrictly, setCheckStrictly] = useState(false);
  const [showLine, setShowLine] = useState(false);
  const [showIcon, setShowIcon] = useState(true);
  const [blockNode, setBlockNode] = useState(true);
  const [multiple, setMultiple] = useState(false);
  const [draggable, setDraggable] = useState(true);
  const [disabled, setDisabled] = useState(false);
  const [indent, setIndent] = useState(24);
  const [searchQuery, setSearchQuery] = useState('');

  const [expandedKeys, setExpandedKeys] = useState<TreeKey[]>(['corp', 'rd', 'fe', 'product']);
  const [autoExpandParent, setAutoExpandParent] = useState(true);
  const [selectedKeys, setSelectedKeys] = useState<TreeKey[]>(['fe-kit']);
  const [checkedKeys, setCheckedKeys] = useState<TreeKey[] | TreeCheckedKeysObject>(['fe-kit', 'pd-ux']);
  const [eventLog, setEventLog] = useState<string[]>([
    '就绪：可勾选复选框、拖拽节点排序，或使用方向键 / Enter / Space 导航。',
  ]);

  const appendLog = (entry: string) => {
    const time = new Date().toLocaleTimeString('zh-CN', { hour12: false });
    setEventLog((prev) => [`[${time}] ${entry}`, ...prev].slice(0, 10));
  };

  const searchResult = useMemo(
    () => searchTreeNodes(treeData, searchQuery),
    [treeData, searchQuery],
  );
  const matchedSet = useMemo(
    () => new Set<TreeKey>(searchResult.matchedKeys),
    [searchResult.matchedKeys],
  );

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (value.trim()) {
      const { expandedKeys: nextExp } = searchTreeNodes(treeData, value);
      setExpandedKeys(nextExp);
      setAutoExpandParent(true);
    }
  };

  const resetTree = () => {
    setTreeData(INITIAL_LAB_TREE);
    setExpandedKeys(['corp', 'rd', 'fe', 'product']);
    setSelectedKeys(['fe-kit']);
    setCheckedKeys(['fe-kit', 'pd-ux']);
    setSearchQuery('');
    appendLog('已重置树结构与所有交互状态');
  };

  const TreeImpl = directoryMode ? Tree.DirectoryTree : Tree;

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', lg: '320px minmax(0, 1fr)' },
        gap: 2.5,
        alignItems: 'start',
      }}
    >
      {/* Left: Configuration Controls */}
      <Paper
        variant="outlined"
        sx={{
          p: 2.25,
          borderRadius: 2,
          borderColor,
          display: 'flex',
          flexDirection: 'column',
          gap: 1.25,
        }}
      >
        <Stack
          direction="row"
          sx={{ alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            Tree 参数控制台
          </Typography>
          <Button size="small" onClick={resetTree}>
            重置
          </Button>
        </Stack>

        <Divider />

        <Stack spacing={0.25}>
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={directoryMode}
                onChange={(e) => setDirectoryMode(e.target.checked)}
              />
            }
            label={<Typography variant="body2">Tree.DirectoryTree 目录树模式</Typography>}
          />
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={checkable}
                onChange={(e) => setCheckable(e.target.checked)}
              />
            }
            label={<Typography variant="body2">checkable 复选框</Typography>}
          />
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={checkStrictly}
                disabled={!checkable}
                onChange={(e) => {
                  const strict = e.target.checked;
                  setCheckStrictly(strict);
                  setCheckedKeys((prev) => {
                    const list = Array.isArray(prev) ? prev : prev.checked;
                    return strict ? { checked: list, halfChecked: [] } : list;
                  });
                }}
              />
            }
            label={<Typography variant="body2">checkStrictly 父子解耦</Typography>}
          />
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={showLine}
                onChange={(e) => setShowLine(e.target.checked)}
              />
            }
            label={<Typography variant="body2">showLine 连接引导线</Typography>}
          />
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={showIcon}
                onChange={(e) => setShowIcon(e.target.checked)}
              />
            }
            label={<Typography variant="body2">showIcon 节点图标</Typography>}
          />
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={blockNode}
                onChange={(e) => setBlockNode(e.target.checked)}
              />
            }
            label={<Typography variant="body2">blockNode 整行高亮</Typography>}
          />
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={multiple}
                onChange={(e) => setMultiple(e.target.checked)}
              />
            }
            label={<Typography variant="body2">multiple 多选</Typography>}
          />
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={draggable}
                onChange={(e) => setDraggable(e.target.checked)}
              />
            }
            label={<Typography variant="body2">draggable 拖拽排序</Typography>}
          />
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={disabled}
                onChange={(e) => setDisabled(e.target.checked)}
              />
            }
            label={<Typography variant="body2">disabled 全局禁用</Typography>}
          />
        </Stack>

        <Divider />

        <Box>
          <Stack
            direction="row"
            sx={{ justifyContent: 'space-between', alignItems: 'center' }}
          >
            <Typography variant="caption" color="text.secondary">
              层级缩进 indent
            </Typography>
            <Typography
              variant="caption"
              className="font-mono-tabular"
              sx={{ fontWeight: 600 }}
            >
              {indent}px
            </Typography>
          </Stack>
          <Slider
            size="small"
            min={16}
            max={36}
            step={2}
            value={indent}
            onChange={(_, val) => setIndent(val as number)}
          />
        </Box>
      </Paper>

      {/* Right: Interactive Preview + Live State */}
      <Stack spacing={2}>
        <Paper
          variant="outlined"
          sx={{
            p: 2.5,
            borderRadius: 2,
            borderColor,
          }}
        >
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            sx={{
              alignItems: { sm: 'center' },
              justifyContent: 'space-between',
              mb: 2,
            }}
          >
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <AccountTreeOutlinedIcon fontSize="small" color="primary" />
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                {directoryMode ? 'Tree.DirectoryTree' : 'Tree'} 实时渲染区
              </Typography>
            </Stack>

            <TextField
              size="small"
              placeholder="输入关键字检索高亮..."
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" color="action" />
                    </InputAdornment>
                  ),
                },
              }}
              sx={{ width: { xs: '100%', sm: 240 } }}
            />
          </Stack>

          <Box
            sx={{
              p: 1.5,
              borderRadius: 1.5,
              border: `1px solid ${borderColor}`,
              bgcolor: isDark ? alpha('#FFFFFF', 0.02) : alpha('#0F172A', 0.015),
            }}
          >
            <TreeImpl
              aria-label="交互实验室树组件"
              treeData={treeData}
              checkable={checkable}
              checkStrictly={checkStrictly}
              showLine={showLine}
              showIcon={showIcon}
              blockNode={blockNode}
              multiple={multiple}
              draggable={draggable}
              disabled={disabled}
              indent={indent}
              icon={
                directoryMode
                  ? undefined
                  : (nodeProps) =>
                      nodeProps.isLeaf ? (
                        <InsertDriveFileOutlinedIcon fontSize="small" />
                      ) : (
                        <FolderOutlinedIcon fontSize="small" />
                      )
              }
              expandedKeys={expandedKeys}
              autoExpandParent={autoExpandParent}
              selectedKeys={selectedKeys}
              checkedKeys={checkedKeys}
              filterTreeNode={(node) => matchedSet.has(node.key)}
              onExpand={(keys, info) => {
                setExpandedKeys(keys);
                setAutoExpandParent(false);
                appendLog(
                  `onExpand: ${String(info.node.title)} -> ${info.expanded ? '展开' : '收起'}`,
                );
              }}
              onSelect={(keys, info) => {
                setSelectedKeys(keys);
                appendLog(
                  `onSelect: [${keys.join(', ')}] (${String(info.node.title)})`,
                );
              }}
              onCheck={(keys, info) => {
                setCheckedKeys(keys);
                const list = Array.isArray(keys) ? keys : keys.checked;
                appendLog(
                  `onCheck: 已选 ${list.length} 项，半选 ${info.halfCheckedKeys.length} 项`,
                );
              }}
              onDrop={(info) => {
                setTreeData((prev) =>
                  applyTreeDrop(prev, {
                    dragKey: info.dragNode.key,
                    dropKey: info.node.key,
                    dropPosition: info.relativeDropPosition,
                  }),
                );
                const posLabel =
                  info.relativeDropPosition === -1
                    ? '之前'
                    : info.relativeDropPosition === 1
                      ? '之后'
                      : '内部';
                appendLog(
                  `onDrop: 移动「${String(info.dragNode.title)}」至「${String(info.node.title)}」${posLabel}`,
                );
              }}
            />
          </Box>

          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{ mt: 2, pt: 1.5, borderTop: `1px solid ${borderColor}` }}
          >
            <Box sx={{ flex: 1 }}>
              <Typography variant="caption" color="text.secondary">
                selectedKeys
              </Typography>
              <Typography
                variant="body2"
                className="font-mono-tabular"
                sx={{ fontSize: '0.78rem', mt: 0.25 }}
              >
                {selectedKeys.length ? selectedKeys.join(', ') : '（空）'}
              </Typography>
            </Box>
            <Box sx={{ flex: 1 }}>
              <Typography variant="caption" color="text.secondary">
                checkedKeys
              </Typography>
              <Typography
                variant="body2"
                className="font-mono-tabular"
                sx={{ fontSize: '0.78rem', mt: 0.25 }}
              >
                {(Array.isArray(checkedKeys) ? checkedKeys : checkedKeys.checked).join(', ') ||
                  '（空）'}
              </Typography>
            </Box>
          </Stack>
        </Paper>

        {/* Event Log */}
        <Paper
          variant="outlined"
          sx={{
            p: 2,
            borderRadius: 2,
            borderColor,
          }}
        >
          <Stack
            direction="row"
            sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1 }}
          >
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              事件回调日志
            </Typography>
            <Button size="small" onClick={() => setEventLog([])}>
              清空
            </Button>
          </Stack>
          <Box
            component="pre"
            className="font-mono-tabular"
            sx={{
              m: 0,
              p: 1.25,
              borderRadius: 1,
              fontSize: '0.75rem',
              lineHeight: 1.65,
              maxHeight: 150,
              overflowY: 'auto',
              bgcolor: isDark ? '#0B111A' : '#F8FAFC',
              color: theme.palette.text.secondary,
            }}
          >
            {eventLog.length > 0 ? eventLog.join('\n') : '暂无事件记录'}
          </Box>
        </Paper>
      </Stack>
    </Box>
  );
};
