import type React from 'react';
import type { SxProps, Theme } from '@mui/material/styles';

export type TreeKey = string | number;

export interface TreeFieldNames {
  title?: string;
  key?: string;
  children?: string;
}

export interface TreeDataNode {
  key: TreeKey;
  title?: React.ReactNode | ((data: TreeDataNode) => React.ReactNode);
  children?: TreeDataNode[];
  disabled?: boolean;
  disableCheckbox?: boolean;
  selectable?: boolean;
  checkable?: boolean;
  isLeaf?: boolean;
  icon?:
    | React.ReactNode
    | ((props: TreeNodeRenderProps<TreeDataNode>) => React.ReactNode);
  switcherIcon?:
    | React.ReactNode
    | ((props: TreeNodeRenderProps<TreeDataNode>) => React.ReactNode);
  className?: string;
  style?: React.CSSProperties;
  [key: string]: unknown;
}

export type TreeNodeRenderProps<T extends TreeDataNode = TreeDataNode> = {
  node: T;
  key: TreeKey;
  expanded: boolean;
  selected: boolean;
  checked: boolean;
  halfChecked: boolean;
  loading: boolean;
  loaded: boolean;
  isLeaf: boolean;
  disabled: boolean;
  level: number;
};

export type EventDataNode<T extends TreeDataNode = TreeDataNode> = T & {
  key: TreeKey;
  expanded: boolean;
  selected: boolean;
  checked: boolean;
  halfChecked: boolean;
  loaded: boolean;
  loading: boolean;
  isLeaf: boolean;
  pos: string;
  dragOver?: boolean;
  dragOverGapTop?: boolean;
  dragOverGapBottom?: boolean;
};

export interface TreeCheckedKeysObject {
  checked: TreeKey[];
  halfChecked: TreeKey[];
}

export type TreeCheckedKeys = TreeKey[] | TreeCheckedKeysObject;

export interface TreeExpandInfo<T extends TreeDataNode = TreeDataNode> {
  node: EventDataNode<T>;
  expanded: boolean;
  nativeEvent: MouseEvent | KeyboardEvent;
}

export interface TreeSelectInfo<T extends TreeDataNode = TreeDataNode> {
  event: 'select';
  selected: boolean;
  node: EventDataNode<T>;
  selectedNodes: T[];
  nativeEvent: MouseEvent | KeyboardEvent;
}

export interface TreeCheckInfo<T extends TreeDataNode = TreeDataNode> {
  event: 'check';
  node: EventDataNode<T>;
  checked: boolean;
  nativeEvent: MouseEvent | KeyboardEvent;
  checkedNodes: T[];
  halfCheckedKeys: TreeKey[];
}

export interface TreeLoadInfo<T extends TreeDataNode = TreeDataNode> {
  event: 'load';
  node: EventDataNode<T>;
}

export interface TreeNodeMouseEventInfo<T extends TreeDataNode = TreeDataNode> {
  event: React.MouseEvent;
  node: EventDataNode<T>;
}

export type TreeDropPosition = -1 | 0 | 1;

export interface TreeAllowDropOptions<T extends TreeDataNode = TreeDataNode> {
  dragNode: EventDataNode<T>;
  dropNode: EventDataNode<T>;
  dropPosition: TreeDropPosition;
}

export interface TreeDragEventInfo<T extends TreeDataNode = TreeDataNode> {
  event: React.DragEvent;
  node: EventDataNode<T>;
}

export interface TreeDragEnterInfo<T extends TreeDataNode = TreeDataNode>
  extends TreeDragEventInfo<T> {
  expandedKeys: TreeKey[];
}

export interface TreeDropInfo<T extends TreeDataNode = TreeDataNode> {
  event: React.DragEvent;
  node: EventDataNode<T>;
  dragNode: EventDataNode<T>;
  dragNodesKeys: TreeKey[];
  dropPosition: number;
  dropToGap: boolean;
  /** Relative drop intent: -1 (before target), 0 (inside target), 1 (after target). */
  relativeDropPosition: TreeDropPosition;
}

export type TreeDraggableConfig<T extends TreeDataNode = TreeDataNode> =
  | boolean
  | ((node: T) => boolean)
  | {
      icon?: React.ReactNode | false;
      nodeDraggable?: (node: T) => boolean;
    };

export type TreeShowLineConfig<T extends TreeDataNode = TreeDataNode> =
  | boolean
  | {
      showLeafIcon?:
        | boolean
        | React.ReactNode
        | ((props: TreeNodeRenderProps<T>) => React.ReactNode);
    };

export interface TreeScrollToOptions {
  key: TreeKey;
  align?: 'top' | 'bottom' | 'auto';
  offset?: number;
}

export interface TreeRef {
  scrollTo: (options: TreeScrollToOptions) => void;
  focus: () => void;
  blur: () => void;
}

export interface TreeProps<T extends TreeDataNode = TreeDataNode> {
  /** Hierarchical tree data array */
  treeData?: T[];
  /** Custom field names mapping for key, title, children */
  fieldNames?: TreeFieldNames;
  /** Render full-width row highlight instead of content-fitted highlight */
  blockNode?: boolean;
  /** Show MUI checkboxes before tree nodes */
  checkable?: boolean;
  /** Decouple parent and child check state when true */
  checkStrictly?: boolean;
  /** Controlled checked keys */
  checkedKeys?: TreeCheckedKeys;
  /** Uncontrolled initial checked keys */
  defaultCheckedKeys?: TreeKey[];
  /** Controlled expanded keys */
  expandedKeys?: TreeKey[];
  /** Uncontrolled initial expanded keys */
  defaultExpandedKeys?: TreeKey[];
  /** Expand all parent nodes initially */
  defaultExpandAll?: boolean;
  /** Automatically expand parent nodes of defaultExpandedKeys on mount */
  defaultExpandParent?: boolean;
  /** Automatically expand ancestors of controlled expandedKeys */
  autoExpandParent?: boolean;
  /** Controlled selected keys */
  selectedKeys?: TreeKey[];
  /** Uncontrolled initial selected keys */
  defaultSelectedKeys?: TreeKey[];
  /** Allow selecting tree nodes (default: true) */
  selectable?: boolean;
  /** Allow selecting multiple nodes */
  multiple?: boolean;
  /** Disable the entire tree */
  disabled?: boolean;
  /** Show node icons */
  showIcon?: boolean;
  /** Custom icon for all nodes (overridden by node.icon) */
  icon?:
    | React.ReactNode
    | ((props: TreeNodeRenderProps<T>) => React.ReactNode);
  /** Show tree hierarchy guide lines */
  showLine?: TreeShowLineConfig<T>;
  /** Custom expand/collapse switcher icon */
  switcherIcon?:
    | React.ReactNode
    | ((props: TreeNodeRenderProps<T>) => React.ReactNode);
  /** Custom title renderer */
  titleRender?: (nodeData: T) => React.ReactNode;
  /** Highlight matching tree nodes */
  filterTreeNode?: (node: EventDataNode<T>) => boolean;
  /** Async child loader invoked when expanding a non-leaf node without children */
  loadData?: (node: EventDataNode<T>) => Promise<void>;
  /** Controlled loaded node keys for async loading */
  loadedKeys?: TreeKey[];
  /** Enable drag and drop reordering */
  draggable?: TreeDraggableConfig<T>;
  /** Guard function determining whether a drop onto a target is permitted */
  allowDrop?: (options: TreeAllowDropOptions<T>) => boolean;
  /** Fixed viewport height in pixels — enables virtual scrolling unless virtual={false} */
  height?: number;
  /** Enable virtual scrolling when height is set (default: true) */
  virtual?: boolean;
  /** Row height in pixels used for layout & virtualization (default: 34) */
  itemHeight?: number;
  /** Indentation per tree depth level in pixels (default: 24) */
  indent?: number;
  /** Empty state message or element when treeData is empty */
  emptyText?: React.ReactNode;
  /** Accessible label for the tree widget */
  'aria-label'?: string;
  /** Accessible labelledby ID for the tree widget */
  'aria-labelledby'?: string;
  /** Accessible describedby ID for the tree widget */
  'aria-describedby'?: string;
  /** Optional HTML id attribute */
  id?: string;
  /** Optional data-testid attribute */
  'data-testid'?: string;
  /** Optional class name */
  className?: string;
  /** Optional inline style */
  style?: React.CSSProperties;
  /** MUI sx prop for the root container */
  sx?: SxProps<Theme>;

  // Callbacks
  onExpand?: (expandedKeys: TreeKey[], info: TreeExpandInfo<T>) => void;
  onSelect?: (selectedKeys: TreeKey[], info: TreeSelectInfo<T>) => void;
  onCheck?: (
    checkedKeys: TreeKey[] | TreeCheckedKeysObject,
    info: TreeCheckInfo<T>,
  ) => void;
  onLoad?: (loadedKeys: TreeKey[], info: TreeLoadInfo<T>) => void;
  onClick?: (event: React.MouseEvent, node: EventDataNode<T>) => void;
  onDoubleClick?: (event: React.MouseEvent, node: EventDataNode<T>) => void;
  onRightClick?: (info: TreeNodeMouseEventInfo<T>) => void;
  onDragStart?: (info: TreeDragEventInfo<T>) => void;
  onDragEnter?: (info: TreeDragEnterInfo<T>) => void;
  onDragOver?: (info: TreeDragEventInfo<T>) => void;
  onDragLeave?: (info: TreeDragEventInfo<T>) => void;
  onDragEnd?: (info: TreeDragEventInfo<T>) => void;
  onDrop?: (info: TreeDropInfo<T>) => void;
}

export type DirectoryTreeExpandAction = false | 'click' | 'doubleClick';

export interface DirectoryTreeProps<T extends TreeDataNode = TreeDataNode>
  extends TreeProps<T> {
  /** Interaction that toggles directory expansion (default: 'click') */
  expandAction?: DirectoryTreeExpandAction;
}

/** Internal indexed representation of a tree node */
export interface TreeEntity<T extends TreeDataNode = TreeDataNode> {
  key: TreeKey;
  node: T;
  parentKey: TreeKey | null;
  childrenKeys: TreeKey[];
  level: number;
  index: number;
  siblingCount: number;
  pos: string;
  isLeaf: boolean;
  disabled: boolean;
  disableCheckbox: boolean;
  checkable: boolean;
  selectable: boolean;
}

/** Flattened visible row ready for rendering or virtualization */
export interface FlattenedTreeNode<T extends TreeDataNode = TreeDataNode> {
  key: TreeKey;
  entity: TreeEntity<T>;
  node: T;
  level: number;
  pos: string;
  isLeaf: boolean;
  isStart: boolean[];
  isEnd: boolean[];
}
