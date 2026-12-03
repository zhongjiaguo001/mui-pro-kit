import React, {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Typography from '@mui/material/Typography';
import { styled, useThemeProps } from '@mui/material/styles';
import FolderOpenOutlinedIcon from '@mui/icons-material/FolderOpenOutlined';
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined';
import InsertDriveFileOutlinedIcon from '@mui/icons-material/InsertDriveFileOutlined';
import { treeClasses } from './treeClasses';
import {
  buildTreeIndex,
  calcDropPosition,
  calcRangeKeys,
  calcVirtualRange,
  collectSubtreeKeys,
  conductCheck,
  expandAncestorKeys,
  flattenVisibleTree,
  isDescendantOrSelf,
  normalizeCheckedKeys,
  resolveTreeFieldNames,
  toggleCheckKey,
  type TreeIndex,
} from './core/treeCore';
import { TreeNodeRow } from './TreeNodeRow';
import type {
  DirectoryTreeProps,
  EventDataNode,
  TreeCheckedKeys,
  TreeCheckedKeysObject,
  TreeDataNode,
  TreeDropPosition,
  TreeKey,
  TreeNodeRenderProps,
  TreeProps,
  TreeRef,
  TreeScrollToOptions,
} from './types';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const DEFAULT_ITEM_HEIGHT = 34;
const DEFAULT_INDENT = 24;
const EMPTY_TREE_DATA: TreeDataNode[] = [];
const EMPTY_KEYS: TreeKey[] = [];

// Hoisted DirectoryTree default MUI icons
const DIR_FOLDER_OPEN_ICON = <FolderOpenOutlinedIcon sx={{ fontSize: 18 }} />;
const DIR_FOLDER_CLOSED_ICON = <FolderOutlinedIcon sx={{ fontSize: 18 }} />;
const DIR_FILE_ICON = <InsertDriveFileOutlinedIcon sx={{ fontSize: 18 }} />;

function renderDirectoryDefaultIcon<T extends TreeDataNode>(
  props: TreeNodeRenderProps<T>,
): React.ReactNode {
  if (props.isLeaf) {
    return DIR_FILE_ICON;
  }
  return props.expanded ? DIR_FOLDER_OPEN_ICON : DIR_FOLDER_CLOSED_ICON;
}

const TreeRootContainer = styled('div', {
  name: 'MuiProTree',
  slot: 'Root',
  overridesResolver: (_props, styles) =>
    [
      styles.empty && { [`& .${treeClasses.empty}`]: styles.empty },
      styles.node && { [`& .${treeClasses.node}`]: styles.node },
      styles.root,
    ].filter(Boolean),
})(({ theme }) => ({
  position: 'relative',
  outline: 'none',
  fontFamily: theme.typography.fontFamily,
  color: theme.palette.text.primary,
  boxSizing: 'border-box',
  '&[data-virtual="true"]': {
    overflowY: 'auto',
    overflowX: 'hidden',
  },
}));

const TreeEmptyState = styled('div')(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: theme.spacing(3, 2),
  color: theme.palette.text.secondary,
  fontSize: theme.typography.body2.fontSize,
}));

function arraysEqual(a: readonly TreeKey[], b: readonly TreeKey[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

interface EventNodeSnapshot<T extends TreeDataNode> {
  treeIndex: TreeIndex<T>;
  expandedKeySet: ReadonlySet<TreeKey>;
  selectedKeySet: ReadonlySet<TreeKey>;
  checkedKeySet: ReadonlySet<TreeKey>;
  halfCheckedKeySet: ReadonlySet<TreeKey>;
  loadedKeySet: ReadonlySet<TreeKey>;
  loadingKeySet: ReadonlySet<TreeKey>;
  dropTarget: { key: TreeKey; position: TreeDropPosition } | null;
}

function createEventNode<T extends TreeDataNode>(
  key: TreeKey,
  snapshot: EventNodeSnapshot<T>,
): EventDataNode<T> | null {
  const entity = snapshot.treeIndex.keyEntities.get(key);
  if (!entity) return null;
  const isDropTarget = snapshot.dropTarget?.key === key;
  return {
    ...entity.node,
    key: entity.key,
    expanded: snapshot.expandedKeySet.has(key),
    selected: snapshot.selectedKeySet.has(key),
    checked: snapshot.checkedKeySet.has(key),
    halfChecked: snapshot.halfCheckedKeySet.has(key),
    loaded: snapshot.loadedKeySet.has(key),
    loading: snapshot.loadingKeySet.has(key),
    isLeaf: entity.isLeaf,
    pos: entity.pos,
    dragOver: isDropTarget && snapshot.dropTarget?.position === 0,
    dragOverGapTop: isDropTarget && snapshot.dropTarget?.position === -1,
    dragOverGapBottom: isDropTarget && snapshot.dropTarget?.position === 1,
  };
}

function TreeInner<T extends TreeDataNode = TreeDataNode>(
  inProps: TreeProps<T> & {
    /** Internal DirectoryTree hook for click/double-click folder expansion + range selection */
    _directoryExpandAction?: false | 'click' | 'doubleClick';
    _isDirectoryTree?: boolean;
  },
  ref: React.ForwardedRef<TreeRef>,
) {
  const props = useThemeProps({ props: inProps, name: 'MuiProTree' });
  const {
    treeData = EMPTY_TREE_DATA as T[],
    fieldNames,
    blockNode = false,
    checkable = false,
    checkStrictly = false,
    checkedKeys: controlledCheckedKeys,
    defaultCheckedKeys,
    expandedKeys: controlledExpandedKeys,
    defaultExpandedKeys,
    defaultExpandAll = false,
    defaultExpandParent = true,
    autoExpandParent = true,
    selectedKeys: controlledSelectedKeys,
    defaultSelectedKeys,
    selectable = true,
    multiple = false,
    disabled = false,
    showIcon = false,
    icon,
    showLine,
    switcherIcon,
    titleRender,
    filterTreeNode,
    loadData,
    loadedKeys: controlledLoadedKeys,
    draggable = false,
    allowDrop,
    height,
    virtual = true,
    itemHeight = DEFAULT_ITEM_HEIGHT,
    indent = DEFAULT_INDENT,
    emptyText = 'No data',
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    'aria-describedby': ariaDescribedBy,
    id,
    'data-testid': dataTestId,
    className,
    style,
    sx,
    onExpand,
    onSelect,
    onCheck,
    onLoad,
    onClick,
    onDoubleClick,
    onRightClick,
    onDragStart,
    onDragEnter,
    onDragOver,
    onDragLeave,
    onDragEnd,
    onDrop,
    _directoryExpandAction,
    _isDirectoryTree = false,
  } = props;

  const treeId = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const lastSelectedAnchorRef = useRef<TreeKey | null>(null);
  const pointerDownRef = useRef(false);

  // Keep latest callbacks without destabilizing row handlers (synced in layout effect below)
  const callbacksRef = useRef({
    onExpand,
    onSelect,
    onCheck,
    onLoad,
    onClick,
    onDoubleClick,
    onRightClick,
    onDragStart,
    onDragEnter,
    onDragOver,
    onDragLeave,
    onDragEnd,
    onDrop,
    loadData,
    allowDrop,
  });

  const fieldKey = fieldNames?.key;
  const fieldTitle = fieldNames?.title;
  const fieldChildren = fieldNames?.children;
  const fields = useMemo(
    () =>
      resolveTreeFieldNames({
        key: fieldKey,
        title: fieldTitle,
        children: fieldChildren,
      }),
    [fieldKey, fieldTitle, fieldChildren],
  );

  const hasLoadData = Boolean(loadData);
  const treeIndex = useMemo(
    () =>
      buildTreeIndex<T>(treeData, fields, {
        hasLoadData,
        treeDisabled: disabled,
        treeCheckable: checkable,
        treeSelectable: selectable,
      }),
    [treeData, fields, hasLoadData, disabled, checkable, selectable],
  );

  // ---------------- Expanded Keys State ----------------
  const isExpandedControlled = controlledExpandedKeys !== undefined;

  const [internalExpandedKeys, setInternalExpandedKeys] = useState<TreeKey[]>(
    () => {
      if (defaultExpandAll) {
        return [...treeIndex.parentKeys];
      }
      if (defaultExpandedKeys && defaultExpandedKeys.length > 0) {
        return defaultExpandParent
          ? expandAncestorKeys(defaultExpandedKeys, treeIndex)
          : [...defaultExpandedKeys];
      }
      return [];
    },
  );

  const effectiveExpandedKeys = useMemo(() => {
    const raw = isExpandedControlled
      ? Array.isArray(controlledExpandedKeys)
        ? controlledExpandedKeys
        : EMPTY_KEYS
      : internalExpandedKeys;
    if (isExpandedControlled && autoExpandParent) {
      return expandAncestorKeys(raw, treeIndex);
    }
    return raw;
  }, [
    autoExpandParent,
    controlledExpandedKeys,
    internalExpandedKeys,
    isExpandedControlled,
    treeIndex,
  ]);

  const expandedKeySet = useMemo(
    () => new Set<TreeKey>(effectiveExpandedKeys),
    [effectiveExpandedKeys],
  );

  // ---------------- Selected Keys State ----------------
  const isSelectedControlled = controlledSelectedKeys !== undefined;
  const [internalSelectedKeys, setInternalSelectedKeys] = useState<TreeKey[]>(
    () => {
      if (!Array.isArray(defaultSelectedKeys)) return EMPTY_KEYS;
      return multiple
        ? [...defaultSelectedKeys]
        : defaultSelectedKeys.slice(0, 1);
    },
  );

  const effectiveSelectedKeys = useMemo(() => {
    if (isSelectedControlled) {
      return Array.isArray(controlledSelectedKeys)
        ? controlledSelectedKeys
        : EMPTY_KEYS;
    }
    if (!multiple && internalSelectedKeys.length > 1) {
      return internalSelectedKeys.slice(0, 1);
    }
    return internalSelectedKeys;
  }, [
    controlledSelectedKeys,
    internalSelectedKeys,
    isSelectedControlled,
    multiple,
  ]);

  const selectedKeySet = useMemo(
    () => new Set<TreeKey>(effectiveSelectedKeys),
    [effectiveSelectedKeys],
  );

  // ---------------- Checked Keys State ----------------
  const isCheckedControlled = controlledCheckedKeys !== undefined;

  const computeCheckedState = useCallback(
    (rawKeys: TreeCheckedKeys | undefined): TreeCheckedKeysObject => {
      const normalized = normalizeCheckedKeys(rawKeys);
      if (checkStrictly) {
        return normalized;
      }
      return conductCheck(normalized.checked, true, treeIndex);
    },
    [checkStrictly, treeIndex],
  );

  const [internalCheckedRecord, setInternalCheckedRecord] = useState<{
    state: TreeCheckedKeysObject;
    index: TreeIndex<T>;
    strict: boolean;
  }>(() => ({
    state: computeCheckedState(defaultCheckedKeys),
    index: treeIndex,
    strict: checkStrictly,
  }));

  // Re-conduct internal checked state only when treeData or checkStrictly actually changes
  const effectiveCheckedState = useMemo(() => {
    if (isCheckedControlled) {
      return computeCheckedState(controlledCheckedKeys);
    }
    if (checkStrictly) {
      return internalCheckedRecord.state;
    }
    if (
      internalCheckedRecord.index === treeIndex &&
      !internalCheckedRecord.strict
    ) {
      return internalCheckedRecord.state;
    }
    return conductCheck(internalCheckedRecord.state.checked, true, treeIndex);
  }, [
    checkStrictly,
    computeCheckedState,
    controlledCheckedKeys,
    internalCheckedRecord,
    isCheckedControlled,
    treeIndex,
  ]);

  const checkedKeySet = useMemo(
    () => new Set<TreeKey>(effectiveCheckedState.checked),
    [effectiveCheckedState.checked],
  );
  const halfCheckedKeySet = useMemo(
    () => new Set<TreeKey>(effectiveCheckedState.halfChecked),
    [effectiveCheckedState.halfChecked],
  );

  // ---------------- Async LoadData State ----------------
  const isLoadedControlled = controlledLoadedKeys !== undefined;
  const [internalLoadedKeys, setInternalLoadedKeys] = useState<TreeKey[]>([]);
  const [loadingKeys, setLoadingKeys] = useState<TreeKey[]>([]);

  const effectiveLoadedKeys = useMemo(() => {
    if (isLoadedControlled) {
      return Array.isArray(controlledLoadedKeys)
        ? controlledLoadedKeys
        : EMPTY_KEYS;
    }
    return internalLoadedKeys;
  }, [controlledLoadedKeys, internalLoadedKeys, isLoadedControlled]);

  const loadedKeySet = useMemo(
    () => new Set<TreeKey>(effectiveLoadedKeys),
    [effectiveLoadedKeys],
  );
  const loadingKeySet = useMemo(
    () => new Set<TreeKey>(loadingKeys),
    [loadingKeys],
  );

  const isMountedRef = useRef(true);
  const loadingKeysRef = useRef<Set<TreeKey>>(new Set());
  const loadedKeysRef = useRef<TreeKey[]>(effectiveLoadedKeys);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useIsomorphicLayoutEffect(() => {
    loadedKeysRef.current = effectiveLoadedKeys;
  }, [effectiveLoadedKeys]);

  // ---------------- Flattened Visible Nodes ----------------
  const flattenedNodes = useMemo(
    () => flattenVisibleTree(treeIndex, expandedKeySet),
    [treeIndex, expandedKeySet],
  );

  const flattenedIndexByKey = useMemo(() => {
    const map = new Map<TreeKey, number>();
    for (let i = 0; i < flattenedNodes.length; i += 1) {
      map.set(flattenedNodes[i].key, i);
    }
    return map;
  }, [flattenedNodes]);

  // ---------------- Keyboard Focus & Virtual Scroll ----------------
  const [activeKey, setActiveKey] = useState<TreeKey | null>(null);
  const [isKeyboardFocus, setIsKeyboardFocus] = useState(false);
  const [scrollTop, setScrollTop] = useState(0);

  const isVirtualized = typeof height === 'number' && height > 0 && virtual !== false;

  const virtualSlice = useMemo(() => {
    if (!isVirtualized || !height) {
      return {
        startIndex: 0,
        endIndex: flattenedNodes.length,
        totalHeight: flattenedNodes.length * itemHeight,
        offsetTop: 0,
      };
    }
    return calcVirtualRange({
      totalCount: flattenedNodes.length,
      itemHeight,
      viewportHeight: height,
      scrollTop,
      overscan: 6,
    });
  }, [flattenedNodes.length, height, isVirtualized, itemHeight, scrollTop]);

  const visibleRows = useMemo(
    () => flattenedNodes.slice(virtualSlice.startIndex, virtualSlice.endIndex),
    [flattenedNodes, virtualSlice.endIndex, virtualSlice.startIndex],
  );

  // Keep native scrollTop aligned when collapsing large subtrees shrinks totalHeight
  useEffect(() => {
    if (!isVirtualized || !height) return;
    const maxScroll = Math.max(0, virtualSlice.totalHeight - height);
    if (scrollTop > maxScroll) {
      if (rootRef.current) {
        rootRef.current.scrollTop = maxScroll;
      }
      setScrollTop(maxScroll);
    }
  }, [height, isVirtualized, scrollTop, virtualSlice.totalHeight]);

  const scrollKeyIntoView = useCallback(
    (options: TreeScrollToOptions) => {
      const idx = flattenedIndexByKey.get(options.key);
      if (idx === undefined) return;
      const container = rootRef.current;
      if (!container) return;

      if (isVirtualized && height) {
        const itemTop = idx * itemHeight;
        const itemBottom = itemTop + itemHeight;
        const currentTop = container.scrollTop;
        const currentBottom = currentTop + height;
        let nextScrollTop = currentTop;

        if (options.align === 'top') {
          nextScrollTop = itemTop;
        } else if (options.align === 'bottom') {
          nextScrollTop = itemBottom - height;
        } else {
          if (itemTop < currentTop) {
            nextScrollTop = itemTop;
          } else if (itemBottom > currentBottom) {
            nextScrollTop = itemBottom - height;
          }
        }
        if (options.offset) {
          nextScrollTop += options.offset;
        }
        const maxScroll = Math.max(0, flattenedNodes.length * itemHeight - height);
        const clamped = Math.max(0, Math.min(nextScrollTop, maxScroll));
        container.scrollTop = clamped;
        setScrollTop(clamped);
        return;
      }

      const rawKeyStr = String(options.key);
      const escapedKey =
        typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
          ? CSS.escape(rawKeyStr)
          : rawKeyStr.replace(/["\\]/g, '\\$&');
      const rowEl = container.querySelector<HTMLElement>(
        `[data-tree-key="${escapedKey}"]`,
      );
      if (rowEl && typeof rowEl.scrollIntoView === 'function') {
        rowEl.scrollIntoView({
          block:
            options.align === 'top'
              ? 'start'
              : options.align === 'bottom'
                ? 'end'
                : 'nearest',
        });
      }
    },
    [flattenedIndexByKey, flattenedNodes.length, height, isVirtualized, itemHeight],
  );

  useImperativeHandle(
    ref,
    () => ({
      scrollTo: scrollKeyIntoView,
      focus: () => rootRef.current?.focus(),
      blur: () => rootRef.current?.blur(),
    }),
    [scrollKeyIntoView],
  );

  // ---------------- Drag & Drop State ----------------
  const [draggingKey, setDraggingKey] = useState<TreeKey | null>(null);
  const draggingKeyRef = useRef<TreeKey | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    key: TreeKey;
    position: TreeDropPosition;
  } | null>(null);
  const dropTargetRef = useRef<{
    key: TreeKey;
    position: TreeDropPosition;
  } | null>(null);

  const isNodeDraggable = useCallback(
    (node: T): boolean => {
      if (disabled || node.disabled) return false;
      if (!draggable) return false;
      if (typeof draggable === 'function') return Boolean(draggable(node));
      if (typeof draggable === 'object') {
        return draggable.nodeDraggable ? Boolean(draggable.nodeDraggable(node)) : true;
      }
      return true;
    },
    [disabled, draggable],
  );

  const dragIconSpec: React.ReactNode | false = useMemo(() => {
    if (typeof draggable === 'object' && draggable !== null) {
      return draggable.icon === false ? false : draggable.icon ?? null;
    }
    return null;
  }, [draggable]);

  // ---------------- Event-Time State Ref (Preserves TreeNodeRow React.memo) ----------------
  const stateRef = useRef({
    treeIndex,
    expandedKeySet,
    effectiveExpandedKeys,
    isExpandedControlled,
    selectedKeySet,
    effectiveSelectedKeys,
    internalSelectedKeys,
    isSelectedControlled,
    multiple,
    checkedKeySet,
    halfCheckedKeySet,
    effectiveCheckedState,
    checkStrictly,
    isCheckedControlled,
    loadedKeySet,
    loadingKeySet,
    isLoadedControlled,
    flattenedNodes,
    dropTarget,
    isNodeDraggable,
    _isDirectoryTree,
    _directoryExpandAction,
  });

  useIsomorphicLayoutEffect(() => {
    callbacksRef.current = {
      onExpand,
      onSelect,
      onCheck,
      onLoad,
      onClick,
      onDoubleClick,
      onRightClick,
      onDragStart,
      onDragEnter,
      onDragOver,
      onDragLeave,
      onDragEnd,
      onDrop,
      loadData,
      allowDrop,
    };
    stateRef.current = {
      treeIndex,
      expandedKeySet,
      effectiveExpandedKeys,
      isExpandedControlled,
      selectedKeySet,
      effectiveSelectedKeys,
      internalSelectedKeys,
      isSelectedControlled,
      multiple,
      checkedKeySet,
      halfCheckedKeySet,
      effectiveCheckedState,
      checkStrictly,
      isCheckedControlled,
      loadedKeySet,
      loadingKeySet,
      isLoadedControlled,
      flattenedNodes,
      dropTarget,
      isNodeDraggable,
      _isDirectoryTree,
      _directoryExpandAction,
    };
  });

  // ---------------- Core Actions (Stable Identity via stateRef) ----------------
  const triggerLoadData = useCallback((key: TreeKey) => {
    const loader = callbacksRef.current.loadData;
    if (!loader) return;
    const state = stateRef.current;
    const entity = state.treeIndex.keyEntities.get(key);
    if (!entity || entity.isLeaf) return;
    if (entity.childrenKeys.length > 0) return;
    if (
      loadedKeysRef.current.includes(key) ||
      loadingKeysRef.current.has(key)
    ) {
      return;
    }

    const eventNode = createEventNode(key, state);
    if (!eventNode) return;

    loadingKeysRef.current.add(key);
    setLoadingKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));

    Promise.resolve(loader(eventNode))
      .then(() => {
        loadingKeysRef.current.delete(key);
        if (!isMountedRef.current) return;
        setLoadingKeys((prev) => prev.filter((k) => k !== key));
        const latestLoaded = loadedKeysRef.current;
        const nextLoaded = latestLoaded.includes(key)
          ? latestLoaded
          : [...latestLoaded, key];
        loadedKeysRef.current = nextLoaded;
        if (!stateRef.current.isLoadedControlled) {
          setInternalLoadedKeys((prev) =>
            prev.includes(key) ? prev : [...prev, key],
          );
        }
        callbacksRef.current.onLoad?.(nextLoaded, {
          event: 'load',
          node: { ...eventNode, loaded: true, loading: false },
        });
      })
      .catch(() => {
        loadingKeysRef.current.delete(key);
        if (!isMountedRef.current) return;
        setLoadingKeys((prev) => prev.filter((k) => k !== key));
      });
  }, []);

  const handleToggleExpand = useCallback(
    (key: TreeKey, event: React.MouseEvent | React.KeyboardEvent) => {
      const state = stateRef.current;
      const entity = state.treeIndex.keyEntities.get(key);
      if (!entity || entity.isLeaf || entity.disabled) return;

      const isCurrentlyExpanded = state.expandedKeySet.has(key);
      const nextExpanded = !isCurrentlyExpanded;
      const nextKeys = nextExpanded
        ? Array.from(new Set([...state.effectiveExpandedKeys, key]))
        : state.effectiveExpandedKeys.filter((k) => k !== key);

      if (!state.isExpandedControlled) {
        setInternalExpandedKeys(nextKeys);
      }

      if (callbacksRef.current.onExpand) {
        const eventNode = createEventNode(key, state);
        if (eventNode) {
          callbacksRef.current.onExpand(nextKeys, {
            node: { ...eventNode, expanded: nextExpanded },
            expanded: nextExpanded,
            nativeEvent: event.nativeEvent as MouseEvent | KeyboardEvent,
          });
        }
      }

      if (nextExpanded) {
        triggerLoadData(key);
      }
    },
    [triggerLoadData],
  );

  const handleSelectNode = useCallback(
    (key: TreeKey, event: React.MouseEvent | React.KeyboardEvent) => {
      const state = stateRef.current;
      const entity = state.treeIndex.keyEntities.get(key);
      if (!entity || entity.disabled || !entity.selectable) return;

      const isCtrlOrMeta =
        'ctrlKey' in event && (event.ctrlKey || event.metaKey);
      const isShift = 'shiftKey' in event && event.shiftKey;

      let nextSelectedKeys: TreeKey[];
      let isNowSelected: boolean;

      if (
        state.multiple &&
        state._isDirectoryTree &&
        isShift &&
        lastSelectedAnchorRef.current !== null
      ) {
        nextSelectedKeys = calcRangeKeys(
          state.flattenedNodes,
          lastSelectedAnchorRef.current,
          key,
        );
        isNowSelected = true;
      } else if (state.multiple && (!state._isDirectoryTree || isCtrlOrMeta)) {
        if (state.selectedKeySet.has(key)) {
          nextSelectedKeys = state.effectiveSelectedKeys.filter((k) => k !== key);
          isNowSelected = false;
        } else {
          nextSelectedKeys = [...state.effectiveSelectedKeys, key];
          isNowSelected = true;
        }
        lastSelectedAnchorRef.current = key;
      } else if (state.multiple && state._isDirectoryTree) {
        // DirectoryTree plain click selects single node and sets shift-anchor
        nextSelectedKeys = [key];
        isNowSelected = true;
        lastSelectedAnchorRef.current = key;
      } else {
        // Single-select mode: clicking selected item deselects (except DirectoryTree keeps selected)
        if (state.selectedKeySet.has(key) && !state._isDirectoryTree) {
          nextSelectedKeys = [];
          isNowSelected = false;
        } else {
          nextSelectedKeys = [key];
          isNowSelected = true;
        }
        lastSelectedAnchorRef.current = key;
      }

      if (
        !state.isSelectedControlled &&
        !arraysEqual(nextSelectedKeys, state.internalSelectedKeys)
      ) {
        setInternalSelectedKeys(nextSelectedKeys);
      }

      if (callbacksRef.current.onSelect) {
        const eventNode = createEventNode(key, state);
        if (eventNode) {
          const selectedNodes = nextSelectedKeys
            .map((k) => state.treeIndex.keyEntities.get(k)?.node)
            .filter((n): n is T => Boolean(n));

          callbacksRef.current.onSelect(nextSelectedKeys, {
            event: 'select',
            selected: isNowSelected,
            node: { ...eventNode, selected: isNowSelected },
            selectedNodes,
            nativeEvent: event.nativeEvent as MouseEvent | KeyboardEvent,
          });
        }
      }
    },
    [],
  );

  const handleToggleCheck = useCallback(
    (
      key: TreeKey,
      nextChecked: boolean,
      event: React.MouseEvent | React.KeyboardEvent,
    ) => {
      const state = stateRef.current;
      const entity = state.treeIndex.keyEntities.get(key);
      if (
        !entity ||
        !entity.checkable ||
        entity.disabled ||
        entity.disableCheckbox
      ) {
        return;
      }

      const nextState = toggleCheckKey(
        key,
        nextChecked,
        state.effectiveCheckedState,
        state.treeIndex,
        state.checkStrictly,
      );

      if (!state.isCheckedControlled) {
        setInternalCheckedRecord({
          state: nextState,
          index: state.treeIndex,
          strict: state.checkStrictly,
        });
      }

      if (callbacksRef.current.onCheck) {
        const eventNode = createEventNode(key, state);
        if (eventNode) {
          const checkedNodes = nextState.checked
            .map((k) => state.treeIndex.keyEntities.get(k)?.node)
            .filter((n): n is T => Boolean(n));

          const payload = state.checkStrictly ? nextState : nextState.checked;
          callbacksRef.current.onCheck(payload, {
            event: 'check',
            node: {
              ...eventNode,
              checked: nextChecked,
              halfChecked: nextState.halfChecked.includes(key),
            },
            checked: nextChecked,
            nativeEvent: event.nativeEvent as MouseEvent | KeyboardEvent,
            checkedNodes,
            halfCheckedKeys: nextState.halfChecked,
          });
        }
      }
    },
    [],
  );

  const handleRowClick = useCallback(
    (key: TreeKey, event: React.MouseEvent) => {
      const state = stateRef.current;
      setActiveKey(key);
      setIsKeyboardFocus(false);

      if (callbacksRef.current.onClick) {
        const eventNode = createEventNode(key, state);
        if (eventNode) {
          callbacksRef.current.onClick(event, eventNode);
        }
      }

      const entity = state.treeIndex.keyEntities.get(key);
      if (!entity || entity.disabled) return;

      handleSelectNode(key, event);

      if (state._directoryExpandAction === 'click' && !entity.isLeaf) {
        handleToggleExpand(key, event);
      }
    },
    [handleSelectNode, handleToggleExpand],
  );

  const handleRowDoubleClick = useCallback(
    (key: TreeKey, event: React.MouseEvent) => {
      const state = stateRef.current;
      if (callbacksRef.current.onDoubleClick) {
        const eventNode = createEventNode(key, state);
        if (eventNode) {
          callbacksRef.current.onDoubleClick(event, eventNode);
        }
      }
      const entity = state.treeIndex.keyEntities.get(key);
      if (
        state._directoryExpandAction === 'doubleClick' &&
        entity &&
        !entity.disabled &&
        !entity.isLeaf
      ) {
        handleToggleExpand(key, event);
      }
    },
    [handleToggleExpand],
  );

  const handleRowContextMenu = useCallback(
    (key: TreeKey, event: React.MouseEvent) => {
      if (!callbacksRef.current.onRightClick) return;
      const eventNode = createEventNode(key, stateRef.current);
      if (eventNode) {
        callbacksRef.current.onRightClick({ event, node: eventNode });
      }
    },
    [],
  );

  // ---------------- Drag & Drop Handlers (Stable Identity via stateRef) ----------------
  const handleDragStart = useCallback(
    (key: TreeKey, event: React.DragEvent) => {
      const state = stateRef.current;
      const entity = state.treeIndex.keyEntities.get(key);
      if (!entity || !state.isNodeDraggable(entity.node)) {
        event.preventDefault();
        return;
      }
      draggingKeyRef.current = key;
      dropTargetRef.current = null;
      setDraggingKey(key);
      setDropTarget(null);
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move';
        try {
          event.dataTransfer.setData('text/plain', String(key));
        } catch {
          // Ignore environments with restricted dataTransfer
        }
      }
      if (callbacksRef.current.onDragStart) {
        const eventNode = createEventNode(key, state);
        if (eventNode) {
          callbacksRef.current.onDragStart({ event, node: eventNode });
        }
      }
    },
    [],
  );

  const evaluateDropTarget = useCallback(
    (
      targetKey: TreeKey,
      event: React.DragEvent,
    ): TreeDropPosition | null => {
      const currentDragKey = draggingKeyRef.current;
      if (currentDragKey === null) return null;
      const state = stateRef.current;
      if (isDescendantOrSelf(currentDragKey, targetKey, state.treeIndex)) {
        return null;
      }

      const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
      const rawPos = calcDropPosition(event.clientY, rect.top, rect.height);

      if (callbacksRef.current.allowDrop) {
        const dragNode = createEventNode(currentDragKey, state);
        const dropNode = createEventNode(targetKey, state);
        if (dragNode && dropNode) {
          const allowed = callbacksRef.current.allowDrop({
            dragNode,
            dropNode,
            dropPosition: rawPos,
          });
          if (!allowed) return null;
        }
      }

      return rawPos;
    },
    [],
  );

  const handleDragEnter = useCallback(
    (key: TreeKey, event: React.DragEvent) => {
      const pos = evaluateDropTarget(key, event);
      if (pos !== null) {
        event.preventDefault();
      }
      const nextTarget = pos !== null ? { key, position: pos } : null;
      dropTargetRef.current = nextTarget;
      setDropTarget(nextTarget);

      if (callbacksRef.current.onDragEnter) {
        const state = stateRef.current;
        const eventNode = createEventNode(key, state);
        if (eventNode) {
          callbacksRef.current.onDragEnter({
            event,
            node: eventNode,
            expandedKeys: state.effectiveExpandedKeys,
          });
        }
      }
    },
    [evaluateDropTarget],
  );

  const handleDragOver = useCallback(
    (key: TreeKey, event: React.DragEvent) => {
      const pos = evaluateDropTarget(key, event);
      if (pos !== null) {
        event.preventDefault();
        if (event.dataTransfer) {
          event.dataTransfer.dropEffect = 'move';
        }
        const nextTarget = { key, position: pos };
        dropTargetRef.current = nextTarget;
        setDropTarget((prev) =>
          prev && prev.key === key && prev.position === pos ? prev : nextTarget,
        );
      } else {
        dropTargetRef.current = null;
        setDropTarget((prev) => (prev === null ? prev : null));
      }

      if (callbacksRef.current.onDragOver) {
        const eventNode = createEventNode(key, stateRef.current);
        if (eventNode) {
          callbacksRef.current.onDragOver({ event, node: eventNode });
        }
      }
    },
    [evaluateDropTarget],
  );

  const handleDragLeave = useCallback(
    (key: TreeKey, event: React.DragEvent) => {
      if (!callbacksRef.current.onDragLeave) return;
      const eventNode = createEventNode(key, stateRef.current);
      if (eventNode) {
        callbacksRef.current.onDragLeave({ event, node: eventNode });
      }
    },
    [],
  );

  const handleDragEnd = useCallback(
    (key: TreeKey, event: React.DragEvent) => {
      draggingKeyRef.current = null;
      dropTargetRef.current = null;
      setDraggingKey(null);
      setDropTarget(null);
      if (callbacksRef.current.onDragEnd) {
        const eventNode = createEventNode(key, stateRef.current);
        if (eventNode) {
          callbacksRef.current.onDragEnd({ event, node: eventNode });
        }
      }
    },
    [],
  );

  const handleDrop = useCallback(
    (targetKey: TreeKey, event: React.DragEvent) => {
      event.preventDefault();
      event.stopPropagation();

      const activeDragKey = draggingKeyRef.current;
      const resolvedPos =
        dropTargetRef.current && dropTargetRef.current.key === targetKey
          ? dropTargetRef.current.position
          : evaluateDropTarget(targetKey, event);

      draggingKeyRef.current = null;
      dropTargetRef.current = null;
      setDraggingKey(null);
      setDropTarget(null);

      if (activeDragKey === null || resolvedPos === null) {
        return;
      }

      const state = stateRef.current;
      const dragNode = createEventNode(activeDragKey, state);
      const dropNode = createEventNode(targetKey, state);
      const targetEntity = state.treeIndex.keyEntities.get(targetKey);

      if (!dragNode || !dropNode || !targetEntity) return;

      const dropToGap = resolvedPos !== 0;
      const dropPosition =
        resolvedPos === -1
          ? targetEntity.index - 1
          : resolvedPos === 1
            ? targetEntity.index + 1
            : targetEntity.index;

      callbacksRef.current.onDrop?.({
        event,
        node: dropNode,
        dragNode,
        dragNodesKeys: collectSubtreeKeys(activeDragKey, state.treeIndex),
        dropPosition,
        dropToGap,
        relativeDropPosition: resolvedPos,
      });
    },
    [evaluateDropTarget],
  );

  // ---------------- WAI-ARIA Keyboard Navigation ----------------
  const handleRootMouseDown = useCallback(() => {
    pointerDownRef.current = true;
  }, []);

  const handleRootDragLeave = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    const related = event.relatedTarget as Node | null;
    if (related && rootRef.current?.contains(related)) {
      return;
    }
    if (dropTargetRef.current !== null) {
      dropTargetRef.current = null;
      setDropTarget(null);
    }
  }, []);

  const handleTreeFocus = useCallback(() => {
    if (disabled || flattenedNodes.length === 0) return;
    const fromPointer = pointerDownRef.current;
    pointerDownRef.current = false;
    if (activeKey === null || !flattenedIndexByKey.has(activeKey)) {
      const firstSelected = effectiveSelectedKeys.find((k) =>
        flattenedIndexByKey.has(k),
      );
      setActiveKey(firstSelected ?? flattenedNodes[0].key);
    }
    setIsKeyboardFocus(!fromPointer);
  }, [activeKey, disabled, effectiveSelectedKeys, flattenedIndexByKey, flattenedNodes]);

  const handleTreeBlur = useCallback(() => {
    pointerDownRef.current = false;
    setIsKeyboardFocus(false);
  }, []);

  const handleTreeKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (disabled || flattenedNodes.length === 0) return;

      const resolvedIdx =
        activeKey !== null ? flattenedIndexByKey.get(activeKey) : undefined;
      const hasVisibleActive = resolvedIdx !== undefined;
      const currentIdx = hasVisibleActive ? resolvedIdx : 0;
      const currentItem = flattenedNodes[currentIdx];

      const moveToIndex = (nextIdx: number) => {
        const clamped = Math.max(0, Math.min(flattenedNodes.length - 1, nextIdx));
        const nextKey = flattenedNodes[clamped].key;
        setActiveKey(nextKey);
        setIsKeyboardFocus(true);
        scrollKeyIntoView({ key: nextKey, align: 'auto' });
      };

      switch (event.key) {
        case 'ArrowDown': {
          event.preventDefault();
          moveToIndex(hasVisibleActive ? currentIdx + 1 : 0);
          break;
        }
        case 'ArrowUp': {
          event.preventDefault();
          moveToIndex(currentIdx - 1);
          break;
        }
        case 'Home': {
          event.preventDefault();
          moveToIndex(0);
          break;
        }
        case 'End': {
          event.preventDefault();
          moveToIndex(flattenedNodes.length - 1);
          break;
        }
        case 'ArrowRight': {
          event.preventDefault();
          if (!currentItem || currentItem.entity.disabled) return;
          if (!currentItem.isLeaf) {
            if (!expandedKeySet.has(currentItem.key)) {
              handleToggleExpand(currentItem.key, event);
            } else if (currentItem.entity.childrenKeys.length > 0) {
              moveToIndex(currentIdx + 1);
            }
          }
          break;
        }
        case 'ArrowLeft': {
          event.preventDefault();
          if (!currentItem) return;
          if (
            !currentItem.isLeaf &&
            expandedKeySet.has(currentItem.key) &&
            !currentItem.entity.disabled
          ) {
            handleToggleExpand(currentItem.key, event);
          } else if (currentItem.entity.parentKey !== null) {
            const parentIdx = flattenedIndexByKey.get(currentItem.entity.parentKey);
            if (parentIdx !== undefined) {
              moveToIndex(parentIdx);
            }
          }
          break;
        }
        case 'Enter': {
          event.preventDefault();
          if (!currentItem || currentItem.entity.disabled) return;
          handleSelectNode(currentItem.key, event);
          if (_directoryExpandAction && !currentItem.isLeaf) {
            handleToggleExpand(currentItem.key, event);
          }
          break;
        }
        case ' ': {
          event.preventDefault();
          if (!currentItem || currentItem.entity.disabled) return;
          if (currentItem.entity.checkable && !currentItem.entity.disableCheckbox) {
            handleToggleCheck(
              currentItem.key,
              !checkedKeySet.has(currentItem.key),
              event,
            );
          } else {
            handleSelectNode(currentItem.key, event);
          }
          break;
        }
        default:
          break;
      }
    },
    [
      _directoryExpandAction,
      activeKey,
      checkedKeySet,
      disabled,
      expandedKeySet,
      flattenedIndexByKey,
      flattenedNodes,
      handleSelectNode,
      handleToggleCheck,
      handleToggleExpand,
      scrollKeyIntoView,
    ],
  );

  const handleScroll = useCallback((event: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(event.currentTarget.scrollTop);
  }, []);

  const activeDescendantId =
    activeKey !== null && flattenedIndexByKey.has(activeKey)
      ? `${treeId}-item-${String(activeKey)}`
      : undefined;

  const renderSnapshot: EventNodeSnapshot<T> | null = filterTreeNode
    ? {
        treeIndex,
        expandedKeySet,
        selectedKeySet,
        checkedKeySet,
        halfCheckedKeySet,
        loadedKeySet,
        loadingKeySet,
        dropTarget,
      }
    : null;

  const renderRow = (item: (typeof flattenedNodes)[number]) => {
    const { key, entity } = item;
    const isMatched =
      filterTreeNode && renderSnapshot
        ? (() => {
            const ev = createEventNode(key, renderSnapshot);
            return ev ? Boolean(filterTreeNode(ev)) : false;
          })()
        : false;
    const isRowActive = activeKey === key;

    return (
      <TreeNodeRow<T>
        key={String(key)}
        item={item}
        treeId={treeId}
        fields={fields}
        itemHeight={itemHeight}
        indent={indent}
        blockNode={blockNode}
        showIcon={showIcon}
        showLine={showLine}
        treeIcon={icon}
        treeSwitcherIcon={switcherIcon}
        titleRender={titleRender}
        expanded={expandedKeySet.has(key)}
        selected={selectedKeySet.has(key)}
        checked={checkedKeySet.has(key)}
        halfChecked={halfCheckedKeySet.has(key)}
        loading={loadingKeySet.has(key)}
        loaded={loadedKeySet.has(key)}
        isActive={isRowActive}
        focusVisible={isRowActive && isKeyboardFocus}
        isMatched={isMatched}
        draggable={isNodeDraggable(entity.node)}
        showDragSlot={Boolean(draggable)}
        dragIcon={dragIconSpec}
        isDragging={draggingKey === key}
        dropPosition={dropTarget?.key === key ? dropTarget.position : null}
        onToggleExpand={handleToggleExpand}
        onRowClick={handleRowClick}
        onRowDoubleClick={handleRowDoubleClick}
        onRowContextMenu={handleRowContextMenu}
        onToggleCheck={handleToggleCheck}
        onDragStart={handleDragStart}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDragEnd={handleDragEnd}
        onDrop={handleDrop}
      />
    );
  };

  return (
    <TreeRootContainer
      ref={rootRef}
      id={id}
      data-testid={dataTestId}
      role="tree"
      tabIndex={disabled ? -1 : 0}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
      aria-multiselectable={multiple || undefined}
      aria-disabled={disabled || undefined}
      aria-activedescendant={activeDescendantId}
      data-virtual={isVirtualized ? 'true' : 'false'}
      className={[treeClasses.root, className].filter(Boolean).join(' ')}
      style={{
        ...(height !== undefined ? { height, overflowY: 'auto' } : {}),
        ...style,
      }}
      sx={sx}
      onMouseDown={handleRootMouseDown}
      onDragLeave={draggable ? handleRootDragLeave : undefined}
      onFocus={handleTreeFocus}
      onBlur={handleTreeBlur}
      onKeyDown={handleTreeKeyDown}
      onScroll={isVirtualized ? handleScroll : undefined}
    >
      {flattenedNodes.length === 0 ? (
        <TreeEmptyState className={treeClasses.empty}>
          {typeof emptyText === 'string' ? (
            <Typography variant="body2" color="text.secondary">
              {emptyText}
            </Typography>
          ) : (
            emptyText
          )}
        </TreeEmptyState>
      ) : isVirtualized ? (
        <div
          style={{
            position: 'relative',
            height: virtualSlice.totalHeight,
            width: '100%',
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              transform: `translateY(${virtualSlice.offsetTop}px)`,
            }}
          >
            {visibleRows.map(renderRow)}
          </div>
        </div>
      ) : (
        visibleRows.map(renderRow)
      )}
    </TreeRootContainer>
  );
}

type InternalTreeProps<T extends TreeDataNode = TreeDataNode> = TreeProps<T> & {
  _directoryExpandAction?: false | 'click' | 'doubleClick';
  _isDirectoryTree?: boolean;
};

const ForwardedTreeInternal = forwardRef(TreeInner) as <
  T extends TreeDataNode = TreeDataNode,
>(
  props: InternalTreeProps<T> & { ref?: React.ForwardedRef<TreeRef> },
) => React.ReactElement;

const ForwardedTree = ForwardedTreeInternal as <
  T extends TreeDataNode = TreeDataNode,
>(
  props: TreeProps<T> & { ref?: React.ForwardedRef<TreeRef> },
) => React.ReactElement;

function DirectoryTreeInner<T extends TreeDataNode = TreeDataNode>(
  props: DirectoryTreeProps<T>,
  ref: React.ForwardedRef<TreeRef>,
) {
  const {
    expandAction = 'click',
    showIcon = true,
    blockNode = true,
    icon = renderDirectoryDefaultIcon as DirectoryTreeProps<T>['icon'],
    ...rest
  } = props;

  return (
    <ForwardedTreeInternal<T>
      {...rest}
      ref={ref}
      showIcon={showIcon}
      blockNode={blockNode}
      icon={icon}
      _directoryExpandAction={expandAction}
      _isDirectoryTree
    />
  );
}

TreeInner.displayName = 'Tree';
DirectoryTreeInner.displayName = 'DirectoryTree';

export const DirectoryTree = forwardRef(DirectoryTreeInner) as <
  T extends TreeDataNode = TreeDataNode,
>(
  props: DirectoryTreeProps<T> & { ref?: React.ForwardedRef<TreeRef> },
) => React.ReactElement;

export type TreeComponent = typeof ForwardedTree & {
  DirectoryTree: typeof DirectoryTree;
};

export const Tree = Object.assign(ForwardedTree, {
  DirectoryTree,
}) as TreeComponent;
