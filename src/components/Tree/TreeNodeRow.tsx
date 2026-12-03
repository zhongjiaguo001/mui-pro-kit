import React, { memo, useCallback } from 'react';
import Checkbox from '@mui/material/Checkbox';
import CircularProgress from '@mui/material/CircularProgress';
import { alpha, styled } from '@mui/material/styles';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import KeyboardArrowRightIcon from '@mui/icons-material/KeyboardArrowRight';
import { getNodeTitleRaw, type ResolvedTreeFieldNames } from './core/treeCore';
import { treeClasses } from './treeClasses';
import type {
  FlattenedTreeNode,
  TreeDataNode,
  TreeDropPosition,
  TreeKey,
  TreeNodeRenderProps,
  TreeShowLineConfig,
} from './types';

// Hoisted static icon elements to prevent recreation on every row render
const SWITCHER_ARROW_ICON = (
  <KeyboardArrowRightIcon sx={{ fontSize: 18, display: 'block' }} />
);
const LOADING_SPINNER = (
  <CircularProgress size={14} thickness={5} color="primary" />
);
const DEFAULT_DRAG_ICON = (
  <DragIndicatorIcon sx={{ fontSize: 16, display: 'block' }} />
);
const DEFAULT_LEAF_ICON = (
  <DescriptionOutlinedIcon sx={{ fontSize: 16, display: 'block' }} />
);

const stopEventPropagation = (event: React.SyntheticEvent) => {
  event.stopPropagation();
};
const CHECKBOX_SLOT_PROPS = {
  input: { 'aria-hidden': true },
} as const;
const HIDDEN_DRAG_SLOT_STYLE: React.CSSProperties = {
  visibility: 'hidden',
  cursor: 'default',
};

const TreeCheckbox = styled(Checkbox)(({ theme }) => ({
  padding: theme.spacing(0.375),
  marginRight: theme.spacing(0.5),
  flexShrink: 0,
  '& .MuiSvgIcon-root': { fontSize: 18 },
}));

const TreeRowRoot = styled('div')(({ theme }) => {
  const isDark = theme.palette.mode === 'dark';
  const selectedBg = alpha(
    theme.palette.primary.main,
    theme.palette.action.selectedOpacity + (isDark ? 0.04 : 0.02),
  );
  const selectedHoverBg = alpha(
    theme.palette.primary.main,
    theme.palette.action.selectedOpacity + theme.palette.action.hoverOpacity + 0.02,
  );
  const dropInsideBg = alpha(theme.palette.primary.main, isDark ? 0.2 : 0.12);

  return {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    width: '100%',
    boxSizing: 'border-box',
    paddingLeft: theme.spacing(0.5),
    paddingRight: theme.spacing(1),
    borderRadius: theme.shape.borderRadius,
    fontFamily: theme.typography.fontFamily,
    fontSize: theme.typography.body2.fontSize,
    lineHeight: 1.43,
    color: theme.palette.text.primary,
    userSelect: 'none',
    transition: theme.transitions.create(['background-color', 'color', 'opacity'], {
      duration: theme.transitions.duration.shortest,
    }),

    '&[data-block-node="true"]': {
      cursor: 'pointer',
      '&:hover:not([data-disabled="true"])': {
        backgroundColor: theme.palette.action.hover,
      },
      '&[data-selected="true"]': {
        backgroundColor: selectedBg,
        color: isDark ? theme.palette.primary.light : theme.palette.primary.main,
        fontWeight: theme.typography.fontWeightMedium,
        '&:hover:not([data-disabled="true"])': {
          backgroundColor: selectedHoverBg,
        },
      },
    },

    '&[data-disabled="true"]': {
      color: theme.palette.text.disabled,
      cursor: 'not-allowed',
    },

    '&[data-dragging="true"]': {
      opacity: 0.42,
    },

    '&[data-focus-visible="true"]': {
      outline: `2px solid ${theme.palette.primary.main}`,
      outlineOffset: -2,
    },

    '&[data-drop-position="0"]': {
      backgroundColor: dropInsideBg,
      boxShadow: `inset 0 0 0 1.5px ${theme.palette.primary.main}`,
    },
  };
});

const IndentHolder = styled('span')({
  display: 'inline-flex',
  alignItems: 'stretch',
  alignSelf: 'stretch',
  flexShrink: 0,
  pointerEvents: 'none',
});

const IndentUnit = styled('span')(({ theme }) => ({
  position: 'relative',
  display: 'inline-block',
  height: '100%',
  flexShrink: 0,
  '&[data-show-line="true"][data-end="false"]::before': {
    content: '""',
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '50%',
    borderLeft: `1px solid ${theme.palette.divider}`,
  },
}));

const SwitcherSlot = styled('span')(({ theme }) => ({
  position: 'relative',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 24,
  height: 24,
  marginRight: theme.spacing(0.25),
  borderRadius: '50%',
  flexShrink: 0,
  color: theme.palette.text.secondary,
  transition: theme.transitions.create(['background-color', 'color'], {
    duration: theme.transitions.duration.shortest,
  }),

  '&[data-interactive="true"]': {
    cursor: 'pointer',
    '&:hover': {
      backgroundColor: theme.palette.action.hover,
      color: theme.palette.text.primary,
    },
  },

  '&[data-leaf="true"]': {
    cursor: 'default',
  },

  // Subtle horizontal & vertical branch lines when showLine is enabled
  '&[data-show-line="true"][data-leaf="true"]::before': {
    content: '""',
    position: 'absolute',
    top: 0,
    bottom: '50%',
    left: '50%',
    borderLeft: `1px solid ${theme.palette.divider}`,
  },
  '&[data-show-line="true"][data-leaf="true"][data-end="false"]::before': {
    bottom: 0,
  },
  '&[data-show-line="true"][data-leaf="true"]::after': {
    content: '""',
    position: 'absolute',
    top: '50%',
    left: '50%',
    right: 2,
    borderTop: `1px solid ${theme.palette.divider}`,
  },
}));

const SwitcherIconRotator = styled('span')(({ theme }) => ({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  transition: theme.transitions.create('transform', {
    duration: theme.transitions.duration.shortest,
  }),
  '&[data-expanded="true"]': {
    transform: 'rotate(90deg)',
  },
}));

const DragHandleSlot = styled('span')(({ theme }) => ({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 18,
  height: 24,
  marginRight: theme.spacing(0.25),
  flexShrink: 0,
  color: theme.palette.text.disabled,
  cursor: 'grab',
  '&:active': {
    cursor: 'grabbing',
  },
  'div:hover > &, div:hover &': {
    color: theme.palette.text.secondary,
  },
}));

const NodeContentWrapper = styled('span')(({ theme }) => {
  const isDark = theme.palette.mode === 'dark';
  const selectedBg = alpha(
    theme.palette.primary.main,
    theme.palette.action.selectedOpacity + (isDark ? 0.04 : 0.02),
  );
  const selectedHoverBg = alpha(
    theme.palette.primary.main,
    theme.palette.action.selectedOpacity + theme.palette.action.hoverOpacity + 0.02,
  );
  const matchedBg = alpha(theme.palette.primary.main, isDark ? 0.2 : 0.1);

  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: theme.spacing(0.75),
    minWidth: 0,
    minHeight: 26,
    padding: theme.spacing(0.25, 1),
    borderRadius: theme.shape.borderRadius,
    transition: theme.transitions.create(['background-color', 'color'], {
      duration: theme.transitions.duration.shortest,
    }),

    '&[data-block-node="true"]': {
      flex: '1 1 auto',
      padding: theme.spacing(0.25, 0.5),
    },

    '&[data-block-node="false"]': {
      maxWidth: '100%',
      '&[data-selectable="true"]': {
        cursor: 'pointer',
        '&:hover': {
          backgroundColor: theme.palette.action.hover,
        },
      },
      '&[data-selected="true"]': {
        backgroundColor: selectedBg,
        color: isDark ? theme.palette.primary.light : theme.palette.primary.main,
        fontWeight: theme.typography.fontWeightMedium,
        '&:hover': {
          backgroundColor: selectedHoverBg,
        },
      },
    },

    '&[data-matched="true"]': {
      backgroundColor: matchedBg,
      color: isDark ? theme.palette.primary.light : theme.palette.primary.main,
      fontWeight: theme.typography.fontWeightBold,
    },
  };
});

const NodeIconSlot = styled('span')(({ theme }) => ({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  color: theme.palette.text.secondary,
  '& svg': {
    fontSize: 18,
  },
  '[data-selected="true"] &': {
    color: 'inherit',
  },
  '[data-disabled="true"] &': {
    color: theme.palette.text.disabled,
  },
}));

const NodeTitleText = styled('span')({
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  minWidth: 0,
});

const DropIndicatorLine = styled('div')(({ theme }) => ({
  position: 'absolute',
  right: theme.spacing(1),
  height: 2,
  backgroundColor: theme.palette.primary.main,
  pointerEvents: 'none',
  zIndex: 2,
  borderRadius: 1,
  '&[data-pos="-1"]': {
    top: 0,
  },
  '&[data-pos="1"]': {
    bottom: 0,
  },
  '&::before': {
    content: '""',
    position: 'absolute',
    left: -4,
    top: -3,
    width: 8,
    height: 8,
    borderRadius: '50%',
    border: `2px solid ${theme.palette.primary.main}`,
    backgroundColor: theme.palette.background.paper,
    boxSizing: 'border-box',
  },
}));

export interface TreeNodeRowProps<T extends TreeDataNode = TreeDataNode> {
  item: FlattenedTreeNode<T>;
  treeId: string;
  fields: ResolvedTreeFieldNames;
  itemHeight: number;
  indent: number;
  blockNode: boolean;
  showIcon: boolean;
  showLine?: TreeShowLineConfig<T>;
  treeIcon?:
    | React.ReactNode
    | ((props: TreeNodeRenderProps<T>) => React.ReactNode);
  treeSwitcherIcon?:
    | React.ReactNode
    | ((props: TreeNodeRenderProps<T>) => React.ReactNode);
  titleRender?: (nodeData: T) => React.ReactNode;
  expanded: boolean;
  selected: boolean;
  checked: boolean;
  halfChecked: boolean;
  loading: boolean;
  loaded: boolean;
  isActive: boolean;
  focusVisible: boolean;
  isMatched: boolean;
  draggable: boolean;
  showDragSlot: boolean;
  dragIcon: React.ReactNode | false;
  isDragging: boolean;
  dropPosition: TreeDropPosition | null;
  onToggleExpand: (key: TreeKey, event: React.MouseEvent) => void;
  onRowClick: (key: TreeKey, event: React.MouseEvent) => void;
  onRowDoubleClick: (key: TreeKey, event: React.MouseEvent) => void;
  onRowContextMenu: (key: TreeKey, event: React.MouseEvent) => void;
  onToggleCheck: (key: TreeKey, nextChecked: boolean, event: React.MouseEvent) => void;
  onDragStart: (key: TreeKey, event: React.DragEvent) => void;
  onDragEnter: (key: TreeKey, event: React.DragEvent) => void;
  onDragOver: (key: TreeKey, event: React.DragEvent) => void;
  onDragLeave: (key: TreeKey, event: React.DragEvent) => void;
  onDragEnd: (key: TreeKey, event: React.DragEvent) => void;
  onDrop: (key: TreeKey, event: React.DragEvent) => void;
}

function TreeNodeRowInner<T extends TreeDataNode>({
  item,
  treeId,
  fields,
  itemHeight,
  indent,
  blockNode,
  showIcon,
  showLine,
  treeIcon,
  treeSwitcherIcon,
  titleRender,
  expanded,
  selected,
  checked,
  halfChecked,
  loading,
  loaded,
  isActive,
  focusVisible,
  isMatched,
  draggable,
  showDragSlot,
  dragIcon,
  isDragging,
  dropPosition,
  onToggleExpand,
  onRowClick,
  onRowDoubleClick,
  onRowContextMenu,
  onToggleCheck,
  onDragStart,
  onDragEnter,
  onDragOver,
  onDragLeave,
  onDragEnd,
  onDrop,
}: TreeNodeRowProps<T>) {
  const { key, entity, node, level, isLeaf, isEnd } = item;
  const { disabled, disableCheckbox, checkable, selectable } = entity;
  const hasShowLine = Boolean(showLine);

  const renderProps: TreeNodeRenderProps<T> = {
    node,
    key,
    expanded,
    selected,
    checked,
    halfChecked,
    loading,
    loaded,
    isLeaf,
    disabled,
    level,
  };

  const handleSwitcherClick = useCallback(
    (event: React.MouseEvent) => {
      event.stopPropagation();
      if (isLeaf || disabled || loading) return;
      onToggleExpand(key, event);
    },
    [disabled, isLeaf, key, loading, onToggleExpand],
  );

  const handleCheckboxClick = useCallback(
    (event: React.MouseEvent) => {
      event.stopPropagation();
      if (disableCheckbox) return;
      onToggleCheck(key, !checked, event);
    },
    [checked, disableCheckbox, key, onToggleCheck],
  );

  const handleContentClick = useCallback(
    (event: React.MouseEvent) => {
      if (blockNode) return;
      onRowClick(key, event);
    },
    [blockNode, key, onRowClick],
  );

  const handleRootClick = useCallback(
    (event: React.MouseEvent) => {
      if (!blockNode) return;
      onRowClick(key, event);
    },
    [blockNode, key, onRowClick],
  );

  const handleDoubleClick = useCallback(
    (event: React.MouseEvent) => {
      onRowDoubleClick(key, event);
    },
    [key, onRowDoubleClick],
  );

  const handleContextMenu = useCallback(
    (event: React.MouseEvent) => {
      onRowContextMenu(key, event);
    },
    [key, onRowContextMenu],
  );

  const handleDragStart = useCallback(
    (event: React.DragEvent) => {
      onDragStart(key, event);
    },
    [key, onDragStart],
  );

  const handleDragEnter = useCallback(
    (event: React.DragEvent) => {
      onDragEnter(key, event);
    },
    [key, onDragEnter],
  );

  const handleDragOver = useCallback(
    (event: React.DragEvent) => {
      onDragOver(key, event);
    },
    [key, onDragOver],
  );

  const handleDragLeave = useCallback(
    (event: React.DragEvent) => {
      onDragLeave(key, event);
    },
    [key, onDragLeave],
  );

  const handleDragEnd = useCallback(
    (event: React.DragEvent) => {
      onDragEnd(key, event);
    },
    [key, onDragEnd],
  );

  const handleDrop = useCallback(
    (event: React.DragEvent) => {
      onDrop(key, event);
    },
    [key, onDrop],
  );

  // Resolve title content
  let titleContent: React.ReactNode;
  if (titleRender) {
    titleContent = titleRender(node);
  } else {
    const rawTitle = getNodeTitleRaw(node, fields);
    if (typeof rawTitle === 'function') {
      titleContent = (rawTitle as (data: T) => React.ReactNode)(node);
    } else {
      titleContent = rawTitle as React.ReactNode;
    }
  }

  // Resolve switcher content
  let switcherContent: React.ReactNode = null;
  if (loading) {
    switcherContent = LOADING_SPINNER;
  } else if (isLeaf) {
    if (showLine && typeof showLine === 'object' && showLine.showLeafIcon) {
      if (showLine.showLeafIcon === true) {
        switcherContent = DEFAULT_LEAF_ICON;
      } else if (typeof showLine.showLeafIcon === 'function') {
        switcherContent = showLine.showLeafIcon(renderProps);
      } else {
        switcherContent = showLine.showLeafIcon;
      }
    } else if (showLine === true) {
      switcherContent = DEFAULT_LEAF_ICON;
    }
  } else {
    const customSwitcher = node.switcherIcon ?? treeSwitcherIcon;
    if (typeof customSwitcher === 'function') {
      switcherContent = customSwitcher(renderProps);
    } else if (customSwitcher !== undefined) {
      switcherContent = (
        <SwitcherIconRotator data-expanded={expanded ? 'true' : 'false'}>
          {customSwitcher}
        </SwitcherIconRotator>
      );
    } else {
      switcherContent = (
        <SwitcherIconRotator data-expanded={expanded ? 'true' : 'false'}>
          {SWITCHER_ARROW_ICON}
        </SwitcherIconRotator>
      );
    }
  }

  // Resolve optional node icon
  let resolvedIcon: React.ReactNode = null;
  if (showIcon) {
    const iconSpec = node.icon ?? treeIcon;
    if (typeof iconSpec === 'function') {
      resolvedIcon = iconSpec(renderProps);
    } else if (iconSpec !== undefined) {
      resolvedIcon = iconSpec;
    }
  }

  const dropIndentPx = level * indent + 28;
  const itemDomId = `${treeId}-item-${String(key)}`;

  return (
    <TreeRowRoot
      id={itemDomId}
      role="treeitem"
      aria-level={level + 1}
      aria-setsize={entity.siblingCount}
      aria-posinset={entity.index + 1}
      aria-expanded={isLeaf ? undefined : expanded}
      aria-selected={selectable ? selected : undefined}
      aria-checked={
        checkable
          ? halfChecked
            ? 'mixed'
            : checked
          : undefined
      }
      aria-disabled={disabled || undefined}
      data-tree-key={String(key)}
      data-selected={selected ? 'true' : 'false'}
      data-active={isActive ? 'true' : 'false'}
      data-focus-visible={isActive && focusVisible ? 'true' : 'false'}
      data-disabled={disabled ? 'true' : 'false'}
      data-block-node={blockNode ? 'true' : 'false'}
      data-dragging={isDragging ? 'true' : 'false'}
      data-drop-position={dropPosition !== null ? String(dropPosition) : undefined}
      className={[treeClasses.node, node.className].filter(Boolean).join(' ')}
      style={
        node.style
          ? { height: itemHeight, ...node.style }
          : { height: itemHeight }
      }
      draggable={draggable && !disabled}
      onClick={handleRootClick}
      onDoubleClick={handleDoubleClick}
      onContextMenu={handleContextMenu}
      onDragStart={draggable && !disabled ? handleDragStart : undefined}
      onDragEnter={draggable ? handleDragEnter : undefined}
      onDragOver={draggable ? handleDragOver : undefined}
      onDragLeave={draggable ? handleDragLeave : undefined}
      onDragEnd={draggable ? handleDragEnd : undefined}
      onDrop={draggable ? handleDrop : undefined}
    >
      {level > 0 ? (
        <IndentHolder aria-hidden="true">
          {Array.from({ length: level }, (_, idx) => (
            <IndentUnit
              key={idx}
              style={{ width: indent }}
              data-show-line={hasShowLine ? 'true' : 'false'}
              data-end={isEnd[idx] ? 'true' : 'false'}
            />
          ))}
        </IndentHolder>
      ) : null}

      {showDragSlot && dragIcon !== false ? (
        <DragHandleSlot
          aria-hidden="true"
          style={draggable && !disabled ? undefined : HIDDEN_DRAG_SLOT_STYLE}
        >
          {dragIcon ?? DEFAULT_DRAG_ICON}
        </DragHandleSlot>
      ) : null}

      <SwitcherSlot
        aria-hidden="true"
        data-leaf={isLeaf ? 'true' : 'false'}
        data-interactive={!isLeaf && !disabled ? 'true' : 'false'}
        data-show-line={hasShowLine ? 'true' : 'false'}
        data-end={isEnd[level] ? 'true' : 'false'}
        onClick={handleSwitcherClick}
        onDoubleClick={stopEventPropagation}
      >
        {switcherContent}
      </SwitcherSlot>

      {checkable ? (
        <TreeCheckbox
          size="small"
          checked={checked}
          indeterminate={halfChecked}
          disabled={disableCheckbox}
          tabIndex={-1}
          slotProps={CHECKBOX_SLOT_PROPS}
          onClick={handleCheckboxClick}
          onDoubleClick={stopEventPropagation}
        />
      ) : null}

      <NodeContentWrapper
        data-block-node={blockNode ? 'true' : 'false'}
        data-selectable={selectable && !disabled ? 'true' : 'false'}
        data-selected={selected ? 'true' : 'false'}
        data-matched={isMatched ? 'true' : 'false'}
        onClick={handleContentClick}
      >
        {resolvedIcon !== null ? <NodeIconSlot>{resolvedIcon}</NodeIconSlot> : null}
        <NodeTitleText>{titleContent}</NodeTitleText>
      </NodeContentWrapper>

      {dropPosition === -1 || dropPosition === 1 ? (
        <DropIndicatorLine
          data-pos={String(dropPosition)}
          style={{ left: dropIndentPx }}
        />
      ) : null}
    </TreeRowRoot>
  );
}

TreeNodeRowInner.displayName = 'TreeNodeRow';

export const TreeNodeRow = memo(TreeNodeRowInner) as <
  T extends TreeDataNode = TreeDataNode,
>(
  props: TreeNodeRowProps<T>,
) => React.ReactElement;
