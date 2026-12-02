import type React from 'react';
import type {
  SelectFieldNames,
  SelectFlattenOption,
  SelectLabeledValue,
  SelectMode,
  SelectOptionData,
  SelectPlacement,
  SelectRawValue,
  SelectSingleValue,
  SelectValue,
} from '../types';

export interface ResolvedFieldNames {
  label: string;
  value: string;
  options: string;
  groupLabel: string;
}

export function resolveFieldNames(
  fieldNames?: SelectFieldNames,
): ResolvedFieldNames {
  const label = fieldNames?.label ?? 'label';
  return {
    label,
    value: fieldNames?.value ?? 'value',
    options: fieldNames?.options ?? 'options',
    groupLabel: fieldNames?.groupLabel ?? label,
  };
}

/**
 * Extract plain searchable text from a label/value/ReactNode recursively.
 */
export function extractSearchableText(node: unknown): string {
  if (node === null || node === undefined || typeof node === 'boolean') {
    return '';
  }
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractSearchableText).join('');
  }
  if (typeof node === 'object' && 'props' in (node as Record<string, unknown>)) {
    const props = (node as { props?: { children?: unknown } }).props;
    return extractSearchableText(props?.children);
  }
  return '';
}

export function isLabeledValue(val: unknown): val is SelectLabeledValue {
  return (
    typeof val === 'object' &&
    val !== null &&
    'value' in (val as Record<string, unknown>)
  );
}

/**
 * Normalize single or array controlled/uncontrolled value into an array of labeled values.
 */
export function normalizeToLabeledValues(
  value: SelectValue,
  isMultiple: boolean,
): SelectLabeledValue[] {
  if (value === undefined || value === null) return [];
  const rawList: SelectSingleValue[] = Array.isArray(value)
    ? value
    : [value];
  const mapped: SelectLabeledValue[] = [];
  const seen = new Set<SelectRawValue>();

  for (const item of rawList) {
    if (item === undefined || item === null) continue;
    const labeled: SelectLabeledValue = isLabeledValue(item)
      ? { value: item.value, label: item.label, key: item.key }
      : { value: item };
    if (!seen.has(labeled.value)) {
      seen.add(labeled.value);
      mapped.push(labeled);
      if (!isMultiple) break;
    }
  }
  return mapped;
}

/**
 * Convert internal selected labeled values back to the external `onChange` value shape.
 */
export function formatExternalValue(
  selected: readonly SelectLabeledValue[],
  isMultiple: boolean,
  labelInValue: boolean,
): SelectValue {
  if (isMultiple) {
    if (labelInValue) {
      return selected.map((item) => ({
        value: item.value,
        label: item.label,
        key: item.key ?? String(item.value),
      }));
    }
    return selected.map((item) => item.value);
  }
  if (selected.length === 0) return undefined;
  const first = selected[0];
  if (labelInValue) {
    return {
      value: first.value,
      label: first.label,
      key: first.key ?? String(first.value),
    };
  }
  return first.value;
}

/**
 * Flatten options (with optional nested groups), apply filtering and sorting,
 * and assign deterministic `optionIndex` indices for keyboard navigation and virtualization.
 */
export function buildFlattenedOptions<OptionType extends SelectOptionData>(params: {
  options: readonly OptionType[];
  fieldNames?: SelectFieldNames;
  searchValue: string;
  filterOption?: boolean | ((inputValue: string, option: OptionType) => boolean);
  optionFilterProp?: string;
  filterSort?: (
    optionA: OptionType,
    optionB: OptionType,
    info: { searchValue: string },
  ) => number;
  mode?: SelectMode;
  selectedValues?: readonly SelectLabeledValue[];
}): {
  flattened: SelectFlattenOption[];
  optionMap: Map<SelectRawValue, SelectFlattenOption>;
  selectableCount: number;
} {
  const {
    options,
    fieldNames,
    searchValue,
    filterOption = true,
    optionFilterProp,
    filterSort,
    mode,
    selectedValues = [],
  } = params;

  const fn = resolveFieldNames(fieldNames);
  const query = searchValue.trim();
  const queryLower = query.toLowerCase();
  const filterProp = optionFilterProp ?? fn.label;

  const optionMap = new Map<SelectRawValue, SelectFlattenOption>();

  const matchesFilter = (rawOption: OptionType): boolean => {
    if (!query || filterOption === false) return true;
    if (typeof filterOption === 'function') {
      return Boolean(filterOption(query, rawOption));
    }
    const propVal = rawOption[filterProp];
    const candidateText =
      extractSearchableText(propVal) ||
      extractSearchableText(rawOption[fn.label]) ||
      String(rawOption[fn.value] ?? '');
    return candidateText.toLowerCase().includes(queryLower);
  };

  const sortBucket = (bucket: OptionType[]): OptionType[] => {
    if (!filterSort || bucket.length <= 1) return bucket;
    return [...bucket].sort((a, b) => filterSort(a, b, { searchValue: query }));
  };

  // First pass: build full optionMap from ALL options (even filtered-out ones)
  // so selected tags always retain their authentic labels while searching.
  const indexRawOption = (raw: OptionType, groupLabel?: React.ReactNode) => {
    const val = raw[fn.value] as SelectRawValue | undefined;
    if (val === undefined || val === null) return;
    const rawLabel = (raw[fn.label] ?? val) as React.ReactNode;
    const titleStr =
      typeof raw.title === 'string'
        ? raw.title
        : extractSearchableText(rawLabel) || String(val);
    if (!optionMap.has(val)) {
      optionMap.set(val, {
        key: `opt-${String(val)}`,
        type: 'option',
        value: val,
        label: rawLabel,
        title: titleStr,
        disabled: Boolean(raw.disabled),
        groupLabel,
        data: raw,
        optionIndex: -1,
      });
    }
  };

  for (const item of options) {
    if (!item || typeof item !== 'object') continue;
    const nested = item[fn.options];
    if (Array.isArray(nested)) {
      const gLabel = item[fn.groupLabel] as React.ReactNode;
      for (const child of nested as OptionType[]) {
        if (!child || typeof child !== 'object') continue;
        indexRawOption(child, gLabel);
      }
    } else {
      indexRawOption(item);
    }
  }

  // Second pass: build filtered & sorted display rows
  const flattened: SelectFlattenOption[] = [];
  let optionCursor = 0;

  // Separate top-level flat options if filterSort is supplied without groups,
  // or preserve group order while sorting within each group.
  const hasAnyGroup = options.some(
    (item) => Boolean(item) && typeof item === 'object' && Array.isArray(item[fn.options]),
  );

  if (!hasAnyGroup) {
    const matched = options.filter((item) => {
      if (!item || typeof item !== 'object') return false;
      const val = item[fn.value];
      return val !== undefined && val !== null && matchesFilter(item);
    });
    const sorted = sortBucket(matched);
    for (const raw of sorted) {
      const val = raw[fn.value] as SelectRawValue;
      const base = optionMap.get(val);
      flattened.push({
        key: `opt-${String(val)}-${optionCursor}`,
        type: 'option',
        value: val,
        label: base ? base.label : ((raw[fn.label] ?? val) as React.ReactNode),
        title: base?.title,
        disabled: Boolean(raw.disabled),
        data: raw,
        optionIndex: optionCursor,
      });
      optionCursor += 1;
    }
  } else {
    let groupIdx = 0;
    for (const item of options) {
      if (!item || typeof item !== 'object') continue;
      const nested = item[fn.options];
      if (Array.isArray(nested)) {
        const gLabel = (item[fn.groupLabel] ?? '') as React.ReactNode;
        const matchedChildren = (nested as OptionType[]).filter((child) => {
          if (!child || typeof child !== 'object') return false;
          const val = child[fn.value];
          return val !== undefined && val !== null && matchesFilter(child);
        });
        if (matchedChildren.length === 0) {
          groupIdx += 1;
          continue;
        }
        flattened.push({
          key: `grp-${groupIdx}-${extractSearchableText(gLabel)}`,
          type: 'group',
          label: gLabel,
          title: typeof item.title === 'string' ? item.title : extractSearchableText(gLabel),
          disabled: true,
          data: item,
          optionIndex: -1,
        });
        const sortedChildren = sortBucket(matchedChildren);
        for (const child of sortedChildren) {
          const val = child[fn.value] as SelectRawValue;
          const base = optionMap.get(val);
          flattened.push({
            key: `opt-${groupIdx}-${String(val)}-${optionCursor}`,
            type: 'option',
            value: val,
            label: base ? base.label : ((child[fn.label] ?? val) as React.ReactNode),
            title: base?.title,
            disabled: Boolean(child.disabled),
            groupLabel: gLabel,
            data: child,
            optionIndex: optionCursor,
          });
          optionCursor += 1;
        }
        groupIdx += 1;
      } else {
        const val = item[fn.value] as SelectRawValue | undefined;
        if (val !== undefined && val !== null && matchesFilter(item)) {
          const base = optionMap.get(val);
          flattened.push({
            key: `opt-${String(val)}-${optionCursor}`,
            type: 'option',
            value: val,
            label: base ? base.label : ((item[fn.label] ?? val) as React.ReactNode),
            title: base?.title,
            disabled: Boolean(item.disabled),
            data: item,
            optionIndex: optionCursor,
          });
          optionCursor += 1;
        }
      }
    }
  }

  // In `tags` mode, synthesize an option for the current search query if not already present,
  // and ensure already-selected custom tags also appear in the dropdown so they can be toggled.
  if (mode === 'tags') {
    const existingDisplayValues = new Set<SelectRawValue>();
    for (const row of flattened) {
      if (row.type === 'option' && row.value !== undefined) {
        existingDisplayValues.add(row.value);
      }
    }

    const existingInMap = query ? optionMap.get(query) : undefined;
    if (query && !existingDisplayValues.has(query) && !existingInMap?.disabled) {
      const synthData: SelectOptionData = {
        [fn.value]: query,
        [fn.label]: query,
        value: query,
        label: query,
      };
      const synth: SelectFlattenOption = {
        key: `tag-new-${query}`,
        type: 'option',
        value: query,
        label: query,
        title: query,
        disabled: false,
        data: synthData,
        optionIndex: 0,
      };
      flattened.unshift(synth);
      existingDisplayValues.add(query);
      if (!optionMap.has(query)) {
        optionMap.set(query, synth);
      }
      // Re-index optionIndex sequentially after unshift
      let idx = 0;
      for (const row of flattened) {
        if (row.type === 'option') {
          row.optionIndex = idx;
          idx += 1;
        }
      }
      optionCursor = idx;
    }

    // Append any custom selected tags that match filter and aren't in options
    for (const sel of selectedValues) {
      if (existingDisplayValues.has(sel.value)) continue;
      const selText = extractSearchableText(sel.label ?? sel.value);
      if (query && filterOption !== false && !selText.toLowerCase().includes(queryLower)) {
        continue;
      }
      const synthData: SelectOptionData = {
        [fn.value]: sel.value,
        [fn.label]: sel.label ?? sel.value,
        value: sel.value,
        label: sel.label ?? sel.value,
      };
      const synth: SelectFlattenOption = {
        key: `tag-sel-${String(sel.value)}`,
        type: 'option',
        value: sel.value,
        label: sel.label ?? sel.value,
        title: selText,
        disabled: false,
        data: synthData,
        optionIndex: optionCursor,
      };
      flattened.push(synth);
      existingDisplayValues.add(sel.value);
      if (!optionMap.has(sel.value)) {
        optionMap.set(sel.value, synth);
      }
      optionCursor += 1;
    }
  }

  return {
    flattened,
    optionMap,
    selectableCount: optionCursor,
  };
}

/**
 * Split raw typed input by `tokenSeparators` in `tags` mode.
 * Returns completed tokens and any trailing partial fragment.
 */
export function splitInputByTokenSeparators(
  input: string,
  tokenSeparators?: readonly string[],
): { tokens: string[]; remainder: string } {
  if (!input || !tokenSeparators || tokenSeparators.length === 0) {
    return { tokens: [], remainder: input };
  }
  const escaped = tokenSeparators
    .filter((sep) => sep.length > 0)
    .map((sep) => sep.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (escaped.length === 0) {
    return { tokens: [], remainder: input };
  }
  const regex = new RegExp(`(?:${escaped.join('|')})`, 'g');
  if (!regex.test(input)) {
    return { tokens: [], remainder: input };
  }
  const parts = input.split(new RegExp(`(?:${escaped.join('|')})`, 'g'));
  const remainder = parts.pop() ?? '';
  const seen = new Set<string>();
  const tokens: string[] = [];
  for (const part of parts) {
    const clean = part.trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      tokens.push(clean);
    }
  }
  return { tokens, remainder };
}

/**
 * Check whether an unselected option is locked due to `maxCount`.
 */
export function isOptionDisabledByMaxCount(
  isSelected: boolean,
  selectedCount: number,
  maxCount?: number,
): boolean {
  if (isSelected) return false;
  if (maxCount === undefined || !Number.isFinite(maxCount)) return false;
  return selectedCount >= Math.max(0, maxCount);
}

/**
 * Find the next enabled row index in `flattened` when stepping with ArrowDown / ArrowUp / Home / End.
 * Returns `-1` if no enabled option exists.
 */
export function findNextEnabledRowIndex(
  flattened: readonly SelectFlattenOption[],
  currentRowIndex: number,
  direction: 1 | -1 | 'first' | 'last',
  isRowDisabled?: (row: SelectFlattenOption) => boolean,
): number {
  const len = flattened.length;
  if (len === 0) return -1;

  const isEnabled = (idx: number): boolean => {
    const row = flattened[idx];
    if (!row || row.type !== 'option' || row.disabled) return false;
    if (isRowDisabled && isRowDisabled(row)) return false;
    return true;
  };

  if (direction === 'first') {
    for (let i = 0; i < len; i += 1) {
      if (isEnabled(i)) return i;
    }
    return -1;
  }

  if (direction === 'last') {
    for (let i = len - 1; i >= 0; i -= 1) {
      if (isEnabled(i)) return i;
    }
    return -1;
  }

  const start =
    currentRowIndex < 0 || currentRowIndex >= len
      ? direction === 1
        ? -1
        : len
      : currentRowIndex;

  for (let step = 1; step <= len; step += 1) {
    const next = (start + direction * step + len * 2) % len;
    if (isEnabled(next)) return next;
  }
  return -1;
}

/**
 * Slice selected tags according to `maxTagCount` (number or `'responsive'`).
 */
export function sliceVisibleTags(
  selected: readonly SelectLabeledValue[],
  maxTagCount: number | 'responsive' | undefined,
  responsiveLimit?: number,
): {
  visible: SelectLabeledValue[];
  omitted: SelectLabeledValue[];
} {
  if (maxTagCount === undefined) {
    return { visible: [...selected], omitted: [] };
  }
  const limit =
    maxTagCount === 'responsive'
      ? Math.max(1, responsiveLimit ?? selected.length)
      : Math.max(0, Math.floor(maxTagCount));

  if (selected.length <= limit) {
    return { visible: [...selected], omitted: [] };
  }
  return {
    visible: selected.slice(0, limit),
    omitted: selected.slice(limit),
  };
}

/**
 * Truncate tag text to `maxTagTextLength` if provided.
 */
export function truncateTagLabel(
  label: React.ReactNode,
  maxTagTextLength?: number,
): React.ReactNode {
  if (
    maxTagTextLength === undefined ||
    maxTagTextLength <= 0 ||
    typeof label !== 'string'
  ) {
    return label;
  }
  if (label.length <= maxTagTextLength) return label;
  return `${label.slice(0, maxTagTextLength)}...`;
}

export interface VirtualRangeResult {
  startIndex: number;
  endIndex: number;
  topPadding: number;
  bottomPadding: number;
  totalHeight: number;
}

/**
 * Compute virtualized slice window for large option lists.
 */
export function computeVirtualRange(params: {
  totalCount: number;
  itemHeight: number;
  viewportHeight: number;
  scrollTop: number;
  overscan?: number;
}): VirtualRangeResult {
  const {
    totalCount,
    itemHeight,
    viewportHeight,
    scrollTop,
    overscan = 4,
  } = params;
  const safeCount = Math.max(0, totalCount);
  const safeItemHeight = Math.max(1, itemHeight);
  const totalHeight = safeCount * safeItemHeight;

  if (safeCount === 0) {
    return {
      startIndex: 0,
      endIndex: -1,
      topPadding: 0,
      bottomPadding: 0,
      totalHeight: 0,
    };
  }

  const safeScrollTop = Math.max(0, Math.min(scrollTop, totalHeight));
  const visibleCount = Math.ceil(Math.max(1, viewportHeight) / safeItemHeight);
  const rawStart = Math.floor(safeScrollTop / safeItemHeight);
  const startIndex = Math.max(0, rawStart - overscan);
  const endIndex = Math.min(safeCount - 1, rawStart + visibleCount + overscan);

  const topPadding = startIndex * safeItemHeight;
  const renderedHeight = (endIndex - startIndex + 1) * safeItemHeight;
  const bottomPadding = Math.max(0, totalHeight - topPadding - renderedHeight);

  return {
    startIndex,
    endIndex,
    topPadding,
    bottomPadding,
    totalHeight,
  };
}

/**
 * Map Ant Design placement names onto MUI Popper placement values.
 */
export function mapSelectPlacement(
  placement: SelectPlacement = 'bottomLeft',
): 'bottom-start' | 'bottom-end' | 'top-start' | 'top-end' {
  switch (placement) {
    case 'bottomRight':
      return 'bottom-end';
    case 'topLeft':
      return 'top-start';
    case 'topRight':
      return 'top-end';
    case 'bottomLeft':
    default:
      return 'bottom-start';
  }
}
