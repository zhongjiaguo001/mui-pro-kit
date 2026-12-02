import type {
  FlattenedTreeNode,
  TreeCheckedKeys,
  TreeCheckedKeysObject,
  TreeDataNode,
  TreeDropPosition,
  TreeEntity,
  TreeFieldNames,
  TreeKey,
} from '../types';

export interface ResolvedTreeFieldNames {
  key: string;
  title: string;
  children: string;
}

export interface TreeIndex<T extends TreeDataNode = TreeDataNode> {
  keyEntities: Map<TreeKey, TreeEntity<T>>;
  rootKeys: TreeKey[];
  allKeys: TreeKey[];
  parentKeys: TreeKey[];
}

export function resolveTreeFieldNames(
  fieldNames?: TreeFieldNames,
): ResolvedTreeFieldNames {
  return {
    key: fieldNames?.key || 'key',
    title: fieldNames?.title || 'title',
    children: fieldNames?.children || 'children',
  };
}

export function getNodeKey<T extends TreeDataNode>(
  node: T,
  fields: ResolvedTreeFieldNames,
  fallbackPos: string,
): TreeKey {
  const raw = (node as Record<string, unknown>)[fields.key];
  if (typeof raw === 'string' || typeof raw === 'number') {
    return raw;
  }
  return fallbackPos;
}

export function getNodeChildren<T extends TreeDataNode>(
  node: T,
  fields: ResolvedTreeFieldNames,
): T[] | undefined {
  const raw = (node as Record<string, unknown>)[fields.children];
  return Array.isArray(raw) ? (raw as T[]) : undefined;
}

export function getNodeTitleRaw<T extends TreeDataNode>(
  node: T,
  fields: ResolvedTreeFieldNames,
): unknown {
  return (node as Record<string, unknown>)[fields.title];
}

/**
 * Indexes a hierarchical treeData array into O(1) lookup structures while
 * gracefully skipping null/undefined dirty entries.
 */
export function buildTreeIndex<T extends TreeDataNode>(
  treeData: readonly T[] | undefined | null,
  fieldNames?: TreeFieldNames,
  options?: { hasLoadData?: boolean; treeDisabled?: boolean; treeCheckable?: boolean; treeSelectable?: boolean },
): TreeIndex<T> {
  const fields = resolveTreeFieldNames(fieldNames);
  const keyEntities = new Map<TreeKey, TreeEntity<T>>();
  const rootKeys: TreeKey[] = [];
  const allKeys: TreeKey[] = [];
  const parentKeys: TreeKey[] = [];

  const hasLoadData = Boolean(options?.hasLoadData);
  const treeDisabled = Boolean(options?.treeDisabled);
  const treeCheckable = Boolean(options?.treeCheckable);
  const treeSelectable = options?.treeSelectable !== false;

  if (!Array.isArray(treeData) || treeData.length === 0) {
    return { keyEntities, rootKeys, allKeys, parentKeys };
  }

  const walk = (
    list: readonly T[],
    parentKey: TreeKey | null,
    parentPos: string,
    level: number,
  ): TreeKey[] => {
    const validNodes: T[] = [];
    for (let i = 0; i < list.length; i += 1) {
      const item = list[i];
      if (item && typeof item === 'object') {
        validNodes.push(item);
      }
    }

    const keysAtLevel: TreeKey[] = [];

    for (let index = 0; index < validNodes.length; index += 1) {
      const node = validNodes[index];
      const pos = `${parentPos}-${index}`;
      const key = getNodeKey(node, fields, pos);

      if (keyEntities.has(key)) {
        // Deduplicate duplicate keys deterministically by keeping first occurrence
        continue;
      }

      const rawChildren = getNodeChildren(node, fields);
      const hasChildrenArray = Array.isArray(rawChildren) && rawChildren.length > 0;

      const disabled = treeDisabled || Boolean(node.disabled);
      const disableCheckbox = disabled || Boolean(node.disableCheckbox);
      const checkable =
        node.checkable !== undefined ? Boolean(node.checkable) : treeCheckable;
      const selectable =
        node.selectable !== undefined ? Boolean(node.selectable) : treeSelectable;

      const entity: TreeEntity<T> = {
        key,
        node,
        parentKey,
        childrenKeys: [],
        level,
        index: keysAtLevel.length,
        siblingCount: 0,
        pos,
        isLeaf:
          node.isLeaf !== undefined
            ? Boolean(node.isLeaf)
            : !hasLoadData,
        disabled,
        disableCheckbox,
        checkable,
        selectable,
      };

      keyEntities.set(key, entity);
      allKeys.push(key);
      keysAtLevel.push(key);

      if (hasChildrenArray && rawChildren) {
        const childKeys = walk(rawChildren, key, pos, level + 1);
        entity.childrenKeys = childKeys;
        if (node.isLeaf === undefined && !hasLoadData) {
          entity.isLeaf = childKeys.length === 0;
        }
      }

      if (!entity.isLeaf) {
        parentKeys.push(key);
      }
    }

    const actualSiblingCount = keysAtLevel.length;
    for (let i = 0; i < actualSiblingCount; i += 1) {
      const entity = keyEntities.get(keysAtLevel[i]);
      if (entity) {
        entity.index = i;
        entity.siblingCount = actualSiblingCount;
      }
    }

    return keysAtLevel;
  };

  const roots = walk(treeData, null, '0', 0);
  rootKeys.push(...roots);

  return { keyEntities, rootKeys, allKeys, parentKeys };
}

/**
 * Expands all ancestor keys of the provided keys so that every target key
 * is reachable in the visible flattened list.
 */
export function expandAncestorKeys<T extends TreeDataNode>(
  keys: readonly TreeKey[] | undefined | null,
  index: TreeIndex<T>,
): TreeKey[] {
  if (!Array.isArray(keys) || keys.length === 0) {
    return [];
  }
  const result = new Set<TreeKey>();

  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i];
    const entity = index.keyEntities.get(key);
    if (!entity) {
      result.add(key);
      continue;
    }

    result.add(key);
    let currParent = entity.parentKey;
    while (currParent !== null) {
      if (result.has(currParent)) {
        break;
      }
      result.add(currParent);
      currParent = index.keyEntities.get(currParent)?.parentKey ?? null;
    }
  }

  return Array.from(result);
}

/**
 * Flattens only currently visible nodes (respecting expandedKeySet) into an
 * ordered array with tree guide-line metadata (isStart, isEnd per depth).
 */
export function flattenVisibleTree<T extends TreeDataNode>(
  index: TreeIndex<T>,
  expandedKeySet: ReadonlySet<TreeKey>,
): FlattenedTreeNode<T>[] {
  const result: FlattenedTreeNode<T>[] = [];

  const visit = (
    keys: readonly TreeKey[],
    parentIsStart: boolean[],
    parentIsEnd: boolean[],
  ) => {
    const len = keys.length;
    for (let i = 0; i < len; i += 1) {
      const key = keys[i];
      const entity = index.keyEntities.get(key);
      if (!entity) continue;

      const isStart = [...parentIsStart, i === 0];
      const isEnd = [...parentIsEnd, i === len - 1];

      result.push({
        key,
        entity,
        node: entity.node,
        level: entity.level,
        pos: entity.pos,
        isLeaf: entity.isLeaf,
        isStart,
        isEnd,
      });

      if (entity.childrenKeys.length > 0 && expandedKeySet.has(key)) {
        visit(entity.childrenKeys, isStart, isEnd);
      }
    }
  };

  visit(index.rootKeys, [], []);
  return result;
}

/**
 * Normalizes checkedKeys prop (array or { checked, halfChecked }) into a
 * consistent object shape.
 */
export function normalizeCheckedKeys(
  checkedKeys?: TreeCheckedKeys,
): TreeCheckedKeysObject {
  if (!checkedKeys) {
    return { checked: [], halfChecked: [] };
  }
  if (Array.isArray(checkedKeys)) {
    return { checked: [...checkedKeys], halfChecked: [] };
  }
  return {
    checked: Array.isArray(checkedKeys.checked) ? [...checkedKeys.checked] : [],
    halfChecked: Array.isArray(checkedKeys.halfChecked)
      ? [...checkedKeys.halfChecked]
      : [],
  };
}

function isEntityCheckInteractive<T extends TreeDataNode>(
  entity: TreeEntity<T>,
): boolean {
  return entity.checkable && !entity.disabled && !entity.disableCheckbox;
}

/**
 * Conducts Ant Design-compatible cascade checkbox calculation:
 * - Top-down: checking a parent checks all interactive descendants;
 *   unchecking a parent unchecks all interactive descendants.
 * - Bottom-up: every ancestor's checked / halfChecked status is derived from
 *   its interactive children.
 */
export function conductCheck<T extends TreeDataNode>(
  keyList: readonly TreeKey[],
  checked: boolean | { checked: false; halfCheckedKeys: TreeKey[] },
  index: TreeIndex<T>,
): TreeCheckedKeysObject {
  const checkedKeys = new Set<TreeKey>();
  const halfCheckedKeys = new Set<TreeKey>();

  // Group entities by level for deterministic top-down & bottom-up passes
  let maxLevel = 0;
  const levelEntities = new Map<number, TreeEntity<T>[]>();

  index.keyEntities.forEach((entity) => {
    if (entity.level > maxLevel) {
      maxLevel = entity.level;
    }
    let list = levelEntities.get(entity.level);
    if (!list) {
      list = [];
      levelEntities.set(entity.level, list);
    }
    list.push(entity);
  });

  // Seed initial keys
  for (let i = 0; i < keyList.length; i += 1) {
    const key = keyList[i];
    if (index.keyEntities.has(key)) {
      checkedKeys.add(key);
    }
  }

  const isFillPass = checked === true;

  if (isFillPass) {
    // 1. Top-down propagation: parent checked -> check all interactive children
    for (let level = 0; level <= maxLevel; level += 1) {
      const entities = levelEntities.get(level);
      if (!entities) continue;
      for (let i = 0; i < entities.length; i += 1) {
        const entity = entities[i];
        if (checkedKeys.has(entity.key)) {
          for (let j = 0; j < entity.childrenKeys.length; j += 1) {
            const child = index.keyEntities.get(entity.childrenKeys[j]);
            if (child && isEntityCheckInteractive(child)) {
              checkedKeys.add(child.key);
            }
          }
        }
      }
    }

    // 2. Bottom-up propagation: derive parent checked & halfChecked from children
    const visitedParents = new Set<TreeKey>();
    for (let level = maxLevel; level >= 0; level -= 1) {
      const entities = levelEntities.get(level);
      if (!entities) continue;
      for (let i = 0; i < entities.length; i += 1) {
        const entity = entities[i];
        if (entity.parentKey === null || visitedParents.has(entity.parentKey)) {
          continue;
        }
        visitedParents.add(entity.parentKey);
        const parent = index.keyEntities.get(entity.parentKey);
        if (!parent || !isEntityCheckInteractive(parent)) {
          continue;
        }

        let allChecked = true;
        let partialChecked = false;
        let hasInteractiveChild = false;

        for (let j = 0; j < parent.childrenKeys.length; j += 1) {
          const child = index.keyEntities.get(parent.childrenKeys[j]);
          if (!child || !isEntityCheckInteractive(child)) continue;
          hasInteractiveChild = true;
          const childChecked = checkedKeys.has(child.key);
          const childHalf = halfCheckedKeys.has(child.key);
          if (!childChecked) {
            allChecked = false;
          }
          if (childChecked || childHalf) {
            partialChecked = true;
          }
        }

        if (hasInteractiveChild) {
          if (allChecked) {
            checkedKeys.add(parent.key);
            halfCheckedKeys.delete(parent.key);
          } else if (partialChecked) {
            checkedKeys.delete(parent.key);
            halfCheckedKeys.add(parent.key);
          } else {
            checkedKeys.delete(parent.key);
            halfCheckedKeys.delete(parent.key);
          }
        }
      }
    }
  } else {
    // Clean / uncheck pass
    const prevHalfChecked = new Set<TreeKey>(
      typeof checked === 'object' ? checked.halfCheckedKeys : [],
    );

    // 1. Top-down: if parent is neither checked nor previously half-checked,
    //    uncheck its interactive children
    for (let level = 0; level <= maxLevel; level += 1) {
      const entities = levelEntities.get(level);
      if (!entities) continue;
      for (let i = 0; i < entities.length; i += 1) {
        const entity = entities[i];
        if (!checkedKeys.has(entity.key) && !prevHalfChecked.has(entity.key)) {
          for (let j = 0; j < entity.childrenKeys.length; j += 1) {
            const child = index.keyEntities.get(entity.childrenKeys[j]);
            if (child && isEntityCheckInteractive(child)) {
              checkedKeys.delete(child.key);
            }
          }
        }
      }
    }

    // 2. Bottom-up: recompute parents after removals
    const visitedParents = new Set<TreeKey>();
    for (let level = maxLevel; level >= 0; level -= 1) {
      const entities = levelEntities.get(level);
      if (!entities) continue;
      for (let i = 0; i < entities.length; i += 1) {
        const entity = entities[i];
        if (entity.parentKey === null || visitedParents.has(entity.parentKey)) {
          continue;
        }
        visitedParents.add(entity.parentKey);
        const parent = index.keyEntities.get(entity.parentKey);
        if (!parent || !isEntityCheckInteractive(parent)) {
          continue;
        }

        let allChecked = true;
        let partialChecked = false;
        let hasInteractiveChild = false;

        for (let j = 0; j < parent.childrenKeys.length; j += 1) {
          const child = index.keyEntities.get(parent.childrenKeys[j]);
          if (!child || !isEntityCheckInteractive(child)) continue;
          hasInteractiveChild = true;
          const childChecked = checkedKeys.has(child.key);
          const childHalf = halfCheckedKeys.has(child.key);
          if (!childChecked) {
            allChecked = false;
          }
          if (childChecked || childHalf) {
            partialChecked = true;
          }
        }

        if (hasInteractiveChild) {
          if (allChecked) {
            checkedKeys.add(parent.key);
            halfCheckedKeys.delete(parent.key);
          } else if (partialChecked) {
            checkedKeys.delete(parent.key);
            halfCheckedKeys.add(parent.key);
          } else {
            checkedKeys.delete(parent.key);
            halfCheckedKeys.delete(parent.key);
          }
        }
      }
    }
  }

  return {
    checked: Array.from(checkedKeys),
    halfChecked: Array.from(halfCheckedKeys),
  };
}

/**
 * Computes the next checked / halfChecked keys after toggling a single target node.
 */
export function toggleCheckKey<T extends TreeDataNode>(
  targetKey: TreeKey,
  nextChecked: boolean,
  currentState: TreeCheckedKeysObject,
  index: TreeIndex<T>,
  checkStrictly: boolean,
): TreeCheckedKeysObject {
  const entity = index.keyEntities.get(targetKey);
  if (!entity || !isEntityCheckInteractive(entity)) {
    return currentState;
  }

  if (checkStrictly) {
    const nextSet = new Set(currentState.checked);
    if (nextChecked) {
      nextSet.add(targetKey);
    } else {
      nextSet.delete(targetKey);
    }
    return {
      checked: Array.from(nextSet),
      halfChecked: currentState.halfChecked.filter((k) => k !== targetKey),
    };
  }

  if (nextChecked) {
    const merged = Array.from(new Set([...currentState.checked, targetKey]));
    return conductCheck(merged, true, index);
  }

  const remaining = currentState.checked.filter((k) => k !== targetKey);
  return conductCheck(
    remaining,
    { checked: false, halfCheckedKeys: currentState.halfChecked },
    index,
  );
}

/**
 * Checks whether `candidateDescendantKey` is the same as or inside the subtree of `ancestorKey`.
 * Used to prevent circular drag-and-drop operations.
 */
export function isDescendantOrSelf<T extends TreeDataNode>(
  ancestorKey: TreeKey,
  candidateDescendantKey: TreeKey,
  index: TreeIndex<T>,
): boolean {
  if (ancestorKey === candidateDescendantKey) {
    return true;
  }
  let current = index.keyEntities.get(candidateDescendantKey)?.parentKey ?? null;
  const guard = new Set<TreeKey>();
  while (current !== null) {
    if (current === ancestorKey) return true;
    if (guard.has(current)) return false;
    guard.add(current);
    current = index.keyEntities.get(current)?.parentKey ?? null;
  }
  return false;
}

/**
 * Collects a node's key plus all descendant keys (for dragNodesKeys).
 */
export function collectSubtreeKeys<T extends TreeDataNode>(
  rootKey: TreeKey,
  index: TreeIndex<T>,
): TreeKey[] {
  const keys: TreeKey[] = [];
  const stack: TreeKey[] = [rootKey];
  const visited = new Set<TreeKey>();

  while (stack.length > 0) {
    const curr = stack.pop()!;
    if (visited.has(curr)) continue;
    visited.add(curr);
    keys.push(curr);

    const entity = index.keyEntities.get(curr);
    if (entity) {
      for (let i = entity.childrenKeys.length - 1; i >= 0; i -= 1) {
        stack.push(entity.childrenKeys[i]);
      }
    }
  }

  return keys;
}

/**
 * Resolves drop zone (-1 = top gap, 0 = inside target, 1 = bottom gap) from
 * pointer Y coordinate relative to target row bounding rect.
 */
export function calcDropPosition(
  clientY: number,
  rectTop: number,
  rectHeight: number,
): TreeDropPosition {
  if (rectHeight <= 0) return 0;
  const offset = clientY - rectTop;
  const threshold = Math.min(8, rectHeight * 0.25);
  if (offset <= threshold) {
    return -1;
  }
  if (offset >= rectHeight - threshold) {
    return 1;
  }
  return 0;
}

/**
 * Immutably moves a dragged node relative to a target node.
 * Returns a new treeData array (or the original array if the move is invalid / circular).
 */
export function applyTreeDrop<T extends TreeDataNode>(
  treeData: readonly T[],
  options: {
    dragKey: TreeKey;
    dropKey: TreeKey;
    dropPosition: TreeDropPosition;
  },
  fieldNames?: TreeFieldNames,
): T[] {
  const { dragKey, dropKey, dropPosition } = options;
  if (dragKey === dropKey) {
    return [...treeData];
  }

  const fields = resolveTreeFieldNames(fieldNames);
  const index = buildTreeIndex(treeData, fieldNames);

  if (!index.keyEntities.has(dragKey) || !index.keyEntities.has(dropKey)) {
    return [...treeData];
  }
  if (isDescendantOrSelf(dragKey, dropKey, index)) {
    return [...treeData];
  }

  let draggedNode: T | null = null;

  const removeNode = (nodes: readonly T[], parentPos: string): T[] => {
    let changed = false;
    const next: T[] = [];
    let validIdx = 0;
    for (let i = 0; i < nodes.length; i += 1) {
      const item = nodes[i];
      if (!item || typeof item !== 'object') continue;
      const pos = `${parentPos}-${validIdx}`;
      validIdx += 1;
      const key = getNodeKey(item, fields, pos);
      if (key === dragKey) {
        draggedNode = item;
        changed = true;
        continue;
      }
      const children = getNodeChildren(item, fields);
      if (children) {
        const nextChildren = removeNode(children, pos);
        if (nextChildren !== children) {
          changed = true;
          next.push({
            ...item,
            [fields.children]: nextChildren,
          });
          continue;
        }
      }
      next.push(item);
    }
    return changed ? next : (nodes as T[]);
  };

  const withoutDragged = removeNode(treeData, '0');
  if (!draggedNode) {
    return [...treeData];
  }

  const nodeToInsert: T = draggedNode;

  const insertNode = (nodes: readonly T[], parentPos: string): T[] => {
    let changed = false;
    const next: T[] = [];
    let validIdx = 0;
    for (let i = 0; i < nodes.length; i += 1) {
      const item = nodes[i];
      if (!item || typeof item !== 'object') continue;
      const pos = `${parentPos}-${validIdx}`;
      validIdx += 1;
      const key = getNodeKey(item, fields, pos);

      if (key === dropKey) {
        changed = true;
        if (dropPosition === -1) {
          next.push(nodeToInsert);
          next.push(item);
        } else if (dropPosition === 1) {
          next.push(item);
          next.push(nodeToInsert);
        } else {
          const existingChildren = getNodeChildren(item, fields) ?? [];
          next.push({
            ...item,
            isLeaf: false,
            [fields.children]: [...existingChildren, nodeToInsert],
          });
        }
        continue;
      }

      const children = getNodeChildren(item, fields);
      if (children) {
        const nextChildren = insertNode(children, pos);
        if (nextChildren !== children) {
          changed = true;
          next.push({
            ...item,
            [fields.children]: nextChildren,
          });
          continue;
        }
      }
      next.push(item);
    }
    return changed ? next : (nodes as T[]);
  };

  return insertNode(withoutDragged, '0');
}

/**
 * Immutably attaches async-loaded children onto the target node key.
 */
export function updateTreeChildren<T extends TreeDataNode>(
  treeData: readonly T[],
  targetKey: TreeKey,
  children: T[],
  fieldNames?: TreeFieldNames,
): T[] {
  if (!Array.isArray(treeData)) return [];
  const fields = resolveTreeFieldNames(fieldNames);

  const walk = (nodes: readonly T[], parentPos: string): T[] => {
    let changed = false;
    let validIdx = 0;
    const next = nodes.map((item) => {
      if (!item || typeof item !== 'object') return item;
      const pos = `${parentPos}-${validIdx}`;
      validIdx += 1;
      const key = getNodeKey(item, fields, pos);
      if (key === targetKey) {
        changed = true;
        return {
          ...item,
          [fields.children]: children,
        };
      }
      const existing = getNodeChildren(item, fields);
      if (existing && existing.length > 0) {
        const updated = walk(existing, pos);
        if (updated !== existing) {
          changed = true;
          return {
            ...item,
            [fields.children]: updated,
          };
        }
      }
      return item;
    });
    return changed ? next : (nodes as T[]);
  };

  return walk(treeData, '0');
}

/**
 * Searches tree nodes by keyword and returns both matched keys and the set of
 * ancestor keys that should be expanded to reveal every match.
 */
export function searchTreeNodes<T extends TreeDataNode>(
  treeData: readonly T[],
  query: string,
  fieldNames?: TreeFieldNames,
): { matchedKeys: TreeKey[]; expandedKeys: TreeKey[] } {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) {
    return { matchedKeys: [], expandedKeys: [] };
  }

  const fields = resolveTreeFieldNames(fieldNames);
  const index = buildTreeIndex(treeData, fieldNames);
  const matchedKeys: TreeKey[] = [];
  const expandedSet = new Set<TreeKey>();

  index.keyEntities.forEach((entity) => {
    const rawTitle = getNodeTitleRaw(entity.node, fields);
    const titleStr =
      typeof rawTitle === 'string' || typeof rawTitle === 'number'
        ? String(rawTitle).toLowerCase()
        : '';

    if (titleStr.includes(trimmed)) {
      matchedKeys.push(entity.key);
      let parent = entity.parentKey;
      while (parent !== null) {
        expandedSet.add(parent);
        parent = index.keyEntities.get(parent)?.parentKey ?? null;
      }
    }
  });

  return {
    matchedKeys,
    expandedKeys: Array.from(expandedSet),
  };
}

/**
 * Computes contiguous visible key range between anchorKey and targetKey
 * (used for Shift+Click range selection in DirectoryTree).
 */
export function calcRangeKeys<T extends TreeDataNode>(
  flattened: readonly FlattenedTreeNode<T>[],
  startKey: TreeKey,
  endKey: TreeKey,
): TreeKey[] {
  let startIndex = -1;
  let endIndex = -1;
  for (let i = 0; i < flattened.length; i += 1) {
    const key = flattened[i].key;
    if (key === startKey) startIndex = i;
    if (key === endKey) endIndex = i;
    if (startIndex !== -1 && endIndex !== -1) break;
  }
  if (startIndex === -1 || endIndex === -1) {
    return [endKey];
  }
  const from = Math.min(startIndex, endIndex);
  const to = Math.max(startIndex, endIndex);
  const keys: TreeKey[] = [];
  for (let i = from; i <= to; i += 1) {
    const item = flattened[i];
    if (!item.entity.disabled && item.entity.selectable) {
      keys.push(item.key);
    }
  }
  return keys;
}

/**
 * Virtualization slice calculator for fixed-height row lists.
 */
export function calcVirtualRange(params: {
  totalCount: number;
  itemHeight: number;
  viewportHeight: number;
  scrollTop: number;
  overscan?: number;
}): {
  startIndex: number;
  endIndex: number;
  totalHeight: number;
  offsetTop: number;
} {
  const { totalCount, itemHeight, viewportHeight, scrollTop, overscan = 6 } =
    params;

  if (totalCount <= 0 || itemHeight <= 0) {
    return { startIndex: 0, endIndex: 0, totalHeight: 0, offsetTop: 0 };
  }

  const totalHeight = totalCount * itemHeight;
  const clampedScroll = Math.max(0, Math.min(scrollTop, Math.max(0, totalHeight - viewportHeight)));
  const visibleStart = Math.floor(clampedScroll / itemHeight);
  const visibleCount = Math.ceil(viewportHeight / itemHeight);

  const startIndex = Math.max(0, visibleStart - overscan);
  const endIndex = Math.min(totalCount, visibleStart + visibleCount + overscan);

  return {
    startIndex,
    endIndex,
    totalHeight,
    offsetTop: startIndex * itemHeight,
  };
}
