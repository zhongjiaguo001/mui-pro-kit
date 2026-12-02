import type {
  NormalizedPanelMeta,
  SplitBarCapabilities,
  SplitterCollapsible,
  SplitterLayout,
  SplitterNormalizedCollapsible,
  SplitterShowCollapsibleIcon,
  SplitterSizeValue,
} from '../types';

const EPSILON = 0.5;
const STRICT_NUMBER_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;

/**
 * Parse a pixel number, `'240px'` string, numeric string, or `'30%'` percentage
 * string into pixels relative to `containerSize`. Returns `null` when unspecified
 * or invalid.
 */
export function parseSizeValue(
  value: SplitterSizeValue | undefined,
  containerSize: number,
): number | null {
  if (value === undefined || value === null) return null;
  const safeContainer = Number.isFinite(containerSize) ? Math.max(0, containerSize) : 0;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null;
    return Math.max(0, value);
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.endsWith('%')) {
    const raw = trimmed.slice(0, -1).trim();
    if (!STRICT_NUMBER_RE.test(raw)) return null;
    const pct = Number(raw);
    if (!Number.isFinite(pct)) return null;
    return Math.max(0, (pct / 100) * safeContainer);
  }
  const rawPx = trimmed.endsWith('px') ? trimmed.slice(0, -2).trim() : trimmed;
  if (!STRICT_NUMBER_RE.test(rawPx)) return null;
  const numeric = Number(rawPx);
  if (!Number.isFinite(numeric)) return null;
  return Math.max(0, numeric);
}

/**
 * Normalize boolean or object `collapsible` configuration into a consistent shape.
 */
export function normalizeCollapsible(
  collapsible?: SplitterCollapsible,
): SplitterNormalizedCollapsible {
  if (!collapsible) {
    return { start: false, end: false, showCollapsibleIcon: 'auto' };
  }
  if (collapsible === true) {
    return { start: true, end: true, showCollapsibleIcon: 'auto' };
  }
  const showCollapsibleIcon: SplitterShowCollapsibleIcon =
    collapsible.showCollapsibleIcon ?? 'auto';
  return {
    start: Boolean(collapsible.start),
    end: Boolean(collapsible.end),
    showCollapsibleIcon,
  };
}

export interface PanelBounds {
  min: number;
  max: number;
}

/**
 * Resolve each panel's `[min, max]` pixel constraints for a given `containerSize`.
 */
export function getPanelBounds(
  panels: readonly NormalizedPanelMeta[],
  containerSize: number,
): PanelBounds[] {
  const safeTotal = Number.isFinite(containerSize) ? Math.max(0, containerSize) : 0;
  return panels.map((panel) => {
    const rawMin = parseSizeValue(panel.min, safeTotal);
    const rawMax = parseSizeValue(panel.max, safeTotal);
    const min = rawMin === null ? 0 : Math.min(safeTotal, Math.max(0, rawMin));
    const max =
      rawMax === null
        ? safeTotal
        : Math.min(safeTotal, Math.max(min, rawMax));
    return { min, max };
  });
}

function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

/**
 * Distribute `remaining` pixels across `indices` respecting `[bounds[i].min, bounds[i].max]`
 * via iterative water-filling so no panel violates its bounds if feasible.
 */
function distributeWithBounds(
  remaining: number,
  indices: number[],
  bounds: PanelBounds[],
  output: number[],
): void {
  if (indices.length === 0) return;
  let active = [...indices];
  let pool = Math.max(0, remaining);

  for (let pass = 0; pass < indices.length + 1 && active.length > 0; pass += 1) {
    const share = pool / active.length;
    let lockedAny = false;
    const nextActive: number[] = [];

    for (const idx of active) {
      const { min, max } = bounds[idx];
      if (share < min - 1e-6) {
        output[idx] = min;
        pool = Math.max(0, pool - min);
        lockedAny = true;
      } else if (share > max + 1e-6) {
        output[idx] = max;
        pool = Math.max(0, pool - max);
        lockedAny = true;
      } else {
        nextActive.push(idx);
      }
    }

    if (!lockedAny) {
      for (const idx of active) {
        output[idx] = Math.max(0, share);
      }
      return;
    }
    active = nextActive;
  }
}

/**
 * Resolve concrete pixel sizes for all panels inside a container of `containerSize` px.
 *
 * Precedence:
 * 1. Explicit controlled `panel.size` (if provided).
 * 2. Existing `previousPercentages` (when resizing container after user interaction)
 *    for uncontrolled panels.
 * 3. `panel.defaultSize` on initial calculation.
 * 4. Flexible even distribution of remaining space across unspecified panels.
 */
export function resolvePanelSizes(
  containerSize: number,
  panels: readonly NormalizedPanelMeta[],
  previousPercentages?: readonly number[] | null,
): number[] {
  const count = panels.length;
  if (count === 0) return [];
  const safeTotal = Number.isFinite(containerSize) ? Math.max(0, containerSize) : 0;
  if (safeTotal === 0) return panels.map(() => 0);

  const bounds = getPanelBounds(panels, safeTotal);
  const sizes: (number | null)[] = new Array(count).fill(null);
  const isControlled: boolean[] = new Array(count).fill(false);

  const hasValidPrev =
    Array.isArray(previousPercentages) && previousPercentages.length === count;

  for (let i = 0; i < count; i += 1) {
    const panel = panels[i];
    if (panel.size !== undefined) {
      const parsed = parseSizeValue(panel.size, safeTotal);
      if (parsed !== null) {
        isControlled[i] = true;
        // Preserve exact 0 for intentionally collapsed controlled panels.
        sizes[i] =
          parsed <= EPSILON && (panel.collapsible.start || panel.collapsible.end)
            ? 0
            : clamp(parsed, bounds[i].min, bounds[i].max);
        continue;
      }
    }

    if (hasValidPrev) {
      const prevPct = previousPercentages[i];
      if (Number.isFinite(prevPct)) {
        const px = Math.max(0, prevPct * safeTotal);
        sizes[i] =
          px <= EPSILON && (panel.collapsible.start || panel.collapsible.end)
            ? 0
            : clamp(px, bounds[i].min, bounds[i].max);
        continue;
      }
    }

    if (panel.defaultSize !== undefined) {
      const parsed = parseSizeValue(panel.defaultSize, safeTotal);
      if (parsed !== null) {
        sizes[i] =
          parsed <= EPSILON && (panel.collapsible.start || panel.collapsible.end)
            ? 0
            : clamp(parsed, bounds[i].min, bounds[i].max);
      }
    }
  }

  const fixedSum = sizes.reduce<number>((sum, val) => sum + (val ?? 0), 0);
  const autoIndices: number[] = [];
  for (let i = 0; i < count; i += 1) {
    if (sizes[i] === null) autoIndices.push(i);
  }

  const resolved: number[] = sizes.map((v) => v ?? 0);

  if (autoIndices.length > 0) {
    const remaining = Math.max(0, safeTotal - fixedSum);
    distributeWithBounds(remaining, autoIndices, bounds, resolved);
  }

  // Reconcile total with safeTotal if fixed/previous sizes did not sum to safeTotal.
  const currentSum = resolved.reduce((acc, v) => acc + v, 0);
  const diff = safeTotal - currentSum;

  if (Math.abs(diff) > 0.01) {
    // Prefer adjusting uncontrolled non-collapsed panels first, then all panels.
    const candidates = Array.from({ length: count }, (_, i) => i).filter(
      (i) => !isControlled[i] && resolved[i] > EPSILON,
    );
    const adjustable =
      candidates.length > 0
        ? candidates
        : Array.from({ length: count }, (_, i) => i).filter((i) => !isControlled[i]);
    const poolIndices =
      adjustable.length > 0
        ? adjustable
        : Array.from({ length: count }, (_, i) => i);

    let remainingDiff = diff;
    for (let pass = 0; pass < count + 1 && Math.abs(remainingDiff) > 0.01; pass += 1) {
      const active = poolIndices.filter((i) => {
        if (remainingDiff > 0) return resolved[i] < bounds[i].max - 1e-4;
        return resolved[i] > bounds[i].min + 1e-4;
      });
      if (active.length === 0) break;

      const weightSum = active.reduce((acc, i) => acc + Math.max(1, resolved[i]), 0);
      let applied = 0;
      for (const i of active) {
        const share = remainingDiff * (Math.max(1, resolved[i]) / weightSum);
        const target = clamp(resolved[i] + share, bounds[i].min, bounds[i].max);
        applied += target - resolved[i];
        resolved[i] = target;
      }
      remainingDiff -= applied;
      if (Math.abs(applied) < 1e-4) break;
    }

    // If still slightly off (e.g. total exceeds safeTotal due to large mins or fixed sizes),
    // scale proportionally so panels never overflow the container.
    const postSum = resolved.reduce((acc, v) => acc + v, 0);
    if (postSum > 0 && Math.abs(postSum - safeTotal) > 0.5) {
      const factor = safeTotal / postSum;
      for (let i = 0; i < count; i += 1) {
        resolved[i] = resolved[i] * factor;
      }
    }
  }

  return resolved;
}

/**
 * Convert pixel sizes to normalized percentages (0..1) relative to `containerSize`.
 */
export function sizesToPercentages(
  sizes: readonly number[],
  containerSize: number,
): number[] {
  if (!Number.isFinite(containerSize) || containerSize <= 0) {
    return sizes.length > 0 ? sizes.map(() => 1 / sizes.length) : [];
  }
  return sizes.map((s) => (Number.isFinite(s) ? Math.max(0, s) : 0) / containerSize);
}

/**
 * Determine if a panel is effectively collapsed (size <= 0.5px).
 */
export function isPanelCollapsed(size: number): boolean {
  return size <= EPSILON;
}

export interface DragCalculationResult {
  sizes: number[];
  /** Effective clamped delta in visual pointer direction (used for lazy ghost preview). */
  clampedVisualDelta: number;
}

/**
 * Compute updated pixel sizes when dragging split bar `barIndex` (between `barIndex`
 * and `barIndex + 1`) by `rawVisualDelta` pixels from `startSizes`.
 */
export function computeDragSizes(
  startSizes: readonly number[],
  barIndex: number,
  rawVisualDelta: number,
  panels: readonly NormalizedPanelMeta[],
  containerSize: number,
  layout: SplitterLayout,
  isRtl = false,
): DragCalculationResult {
  const sizes = [...startSizes];
  const beforeIdx = barIndex;
  const afterIdx = barIndex + 1;

  if (
    beforeIdx < 0 ||
    afterIdx >= panels.length ||
    startSizes.length !== panels.length ||
    !Number.isFinite(rawVisualDelta) ||
    !Number.isFinite(containerSize) ||
    containerSize <= 0 ||
    !panels[beforeIdx].resizable ||
    !panels[afterIdx].resizable
  ) {
    return { sizes, clampedVisualDelta: 0 };
  }

  const directionSign = layout === 'horizontal' && isRtl ? -1 : 1;
  const logicalDelta = rawVisualDelta * directionSign;

  const bounds = getPanelBounds(panels, containerSize);
  const startBefore = startSizes[beforeIdx] ?? 0;
  const startAfter = startSizes[afterIdx] ?? 0;
  const pairTotal = startBefore + startAfter;

  // If a panel started collapsed (0px), allow expanding smoothly from 0 up to max,
  // while respecting min on the non-collapsed panel (and once expanded past min, clamping normally).
  const beforeWasCollapsed = isPanelCollapsed(startBefore);
  const afterWasCollapsed = isPanelCollapsed(startAfter);

  const effectiveMinBefore = beforeWasCollapsed ? 0 : bounds[beforeIdx].min;
  const effectiveMaxBefore = bounds[beforeIdx].max;
  const effectiveMinAfter = afterWasCollapsed ? 0 : bounds[afterIdx].min;
  const effectiveMaxAfter = bounds[afterIdx].max;

  const lowerBoundBefore = Math.max(effectiveMinBefore, pairTotal - effectiveMaxAfter);
  const upperBoundBefore = Math.min(effectiveMaxBefore, pairTotal - effectiveMinAfter);

  let nextBefore: number;
  if (lowerBoundBefore > upperBoundBefore) {
    nextBefore = clamp(startBefore, 0, pairTotal);
  } else {
    nextBefore = clamp(startBefore + logicalDelta, lowerBoundBefore, upperBoundBefore);
  }

  const nextAfter = Math.max(0, pairTotal - nextBefore);
  sizes[beforeIdx] = nextBefore;
  sizes[afterIdx] = nextAfter;

  const actualLogicalDelta = nextBefore - startBefore;
  return {
    sizes,
    clampedVisualDelta: actualLogicalDelta * directionSign,
  };
}

/**
 * Determine capabilities and button states for split bar `barIndex` between
 * `panels[barIndex]` (before) and `panels[barIndex + 1]` (after).
 */
export function getSplitBarCapabilities(
  barIndex: number,
  panels: readonly NormalizedPanelMeta[],
  sizes: readonly number[],
): SplitBarCapabilities {
  const before = panels[barIndex];
  const after = panels[barIndex + 1];

  if (!before || !after) {
    return {
      resizable: false,
      startAction: null,
      startTargetIndex: null,
      endAction: null,
      endTargetIndex: null,
      startIconMode: 'auto',
      endIconMode: 'auto',
    };
  }

  const resizable = before.resizable && after.resizable;
  const hasMeasuredSizes = sizes.length === panels.length;
  const isUnmeasuredCollapsed = (panel: NormalizedPanelMeta): boolean => {
    const explicit = panel.size ?? panel.defaultSize;
    if (explicit === undefined) return false;
    const parsed = parseSizeValue(explicit, 1000);
    return parsed !== null && isPanelCollapsed(parsed);
  };
  const beforeCollapsed = hasMeasuredSizes
    ? isPanelCollapsed(sizes[barIndex] ?? 0)
    : isUnmeasuredCollapsed(before);
  const afterCollapsed = hasMeasuredSizes
    ? isPanelCollapsed(sizes[barIndex + 1] ?? 0)
    : isUnmeasuredCollapsed(after);

  // Start button (← in LTR / ↑ in vertical):
  // - If `after` is collapsed and `after.collapsible.end` is enabled -> expands `after`.
  // - Else if `before` is NOT collapsed and `before.collapsible.start` is enabled -> collapses `before`.
  let startAction: SplitBarCapabilities['startAction'] = null;
  let startTargetIndex: number | null = null;
  let startIconMode: SplitterShowCollapsibleIcon = 'auto';

  if (afterCollapsed && after.collapsible.end) {
    startAction = 'expand';
    startTargetIndex = barIndex + 1;
    startIconMode = after.collapsible.showCollapsibleIcon;
  } else if (!beforeCollapsed && before.collapsible.start) {
    startAction = 'collapse';
    startTargetIndex = barIndex;
    startIconMode = before.collapsible.showCollapsibleIcon;
  }

  // End button (→ in LTR / ↓ in vertical):
  // - If `before` is collapsed and `before.collapsible.start` is enabled -> expands `before`.
  // - Else if `after` is NOT collapsed and `after.collapsible.end` is enabled -> collapses `after`.
  let endAction: SplitBarCapabilities['endAction'] = null;
  let endTargetIndex: number | null = null;
  let endIconMode: SplitterShowCollapsibleIcon = 'auto';

  if (beforeCollapsed && before.collapsible.start) {
    endAction = 'expand';
    endTargetIndex = barIndex;
    endIconMode = before.collapsible.showCollapsibleIcon;
  } else if (!afterCollapsed && after.collapsible.end) {
    endAction = 'collapse';
    endTargetIndex = barIndex + 1;
    endIconMode = after.collapsible.showCollapsibleIcon;
  }

  return {
    resizable,
    startAction,
    startTargetIndex,
    endAction,
    endTargetIndex,
    startIconMode,
    endIconMode,
  };
}

export interface CollapseResult {
  sizes: number[];
  collapsed: boolean[];
  nextCache: Record<number, number>;
}

/**
 * Execute a collapse or expand trigger on split bar `barIndex` in direction `'start' | 'end'`.
 */
export function computeCollapseSizes(
  currentSizes: readonly number[],
  barIndex: number,
  direction: 'start' | 'end',
  panels: readonly NormalizedPanelMeta[],
  containerSize: number,
  cacheCollapsedSize: Readonly<Record<number, number>>,
): CollapseResult {
  const sizes = [...currentSizes];
  const nextCache: Record<number, number> = { ...cacheCollapsedSize };

  if (
    currentSizes.length !== panels.length ||
    !Number.isFinite(containerSize) ||
    containerSize <= 0
  ) {
    return {
      sizes,
      collapsed: sizes.map((s) => isPanelCollapsed(s)),
      nextCache,
    };
  }

  const caps = getSplitBarCapabilities(barIndex, panels, currentSizes);

  const action = direction === 'start' ? caps.startAction : caps.endAction;
  const targetIndex =
    direction === 'start' ? caps.startTargetIndex : caps.endTargetIndex;

  if (!action || targetIndex === null) {
    return {
      sizes,
      collapsed: sizes.map((s) => isPanelCollapsed(s)),
      nextCache,
    };
  }

  const neighborIndex = targetIndex === barIndex ? barIndex + 1 : barIndex;
  const bounds = getPanelBounds(panels, containerSize);

  if (action === 'collapse') {
    const collapsingSize = sizes[targetIndex] ?? 0;
    if (collapsingSize > EPSILON) {
      nextCache[targetIndex] = collapsingSize;
    }
    sizes[targetIndex] = 0;

    // Prefer giving freed space to the adjacent neighbor up to its max bound;
    // spill any remainder across other non-collapsed panels, and if all panels
    // are capped, let the neighbor absorb the rest so total width never shrinks.
    let remaining = collapsingSize;
    const neighborRoom = Math.max(
      0,
      bounds[neighborIndex].max - (sizes[neighborIndex] ?? 0),
    );
    const toNeighbor = Math.min(remaining, neighborRoom);
    sizes[neighborIndex] = (sizes[neighborIndex] ?? 0) + toNeighbor;
    remaining -= toNeighbor;

    if (remaining > EPSILON) {
      for (let i = 0; i < sizes.length && remaining > EPSILON; i += 1) {
        if (i === targetIndex || i === neighborIndex) continue;
        if (isPanelCollapsed(sizes[i])) continue;
        const room = Math.max(0, bounds[i].max - sizes[i]);
        if (room <= EPSILON) continue;
        const grant = Math.min(room, remaining);
        sizes[i] += grant;
        remaining -= grant;
      }
    }

    if (remaining > EPSILON) {
      sizes[neighborIndex] = (sizes[neighborIndex] ?? 0) + remaining;
    }
  } else {
    // Expand targetIndex by restoring its cached size (or default/min/equal fallback).
    const cached = nextCache[targetIndex];
    const parsedDefault = parseSizeValue(panels[targetIndex].defaultSize, containerSize);
    const fallbackSize =
      parsedDefault !== null && parsedDefault > EPSILON
        ? parsedDefault
        : bounds[targetIndex].min > EPSILON
          ? bounds[targetIndex].min
          : containerSize / Math.max(1, panels.length);

    const desiredRaw = cached !== undefined && cached > EPSILON ? cached : fallbackSize;
    const desired = clamp(
      desiredRaw,
      bounds[targetIndex].min,
      bounds[targetIndex].max,
    );

    const neighborCurrent = sizes[neighborIndex] ?? 0;
    const neighborMin = bounds[neighborIndex].min;
    const availableFromNeighbor = Math.max(0, neighborCurrent - neighborMin);

    let restored = Math.min(desired, availableFromNeighbor);
    sizes[neighborIndex] = neighborCurrent - restored;

    // If neighbor alone could not satisfy desired size, borrow from other non-collapsed panels.
    let shortfall = desired - restored;
    if (shortfall > EPSILON) {
      for (let i = 0; i < sizes.length && shortfall > EPSILON; i += 1) {
        if (i === targetIndex || i === neighborIndex) continue;
        if (isPanelCollapsed(sizes[i])) continue;
        const spare = Math.max(0, sizes[i] - bounds[i].min);
        if (spare <= EPSILON) continue;
        const take = Math.min(spare, shortfall);
        sizes[i] -= take;
        restored += take;
        shortfall -= take;
      }
    }

    // Last resort if all panels are tight: take up to half of neighbor if neighbor has room.
    if (restored <= EPSILON && neighborCurrent > EPSILON) {
      restored = Math.min(desired, neighborCurrent * 0.5);
      sizes[neighborIndex] = Math.max(0, neighborCurrent - restored);
    }

    sizes[targetIndex] = restored;
    delete nextCache[targetIndex];
  }

  return {
    sizes,
    collapsed: sizes.map((s) => isPanelCollapsed(s)),
    nextCache,
  };
}

/**
 * Translate a keyboard event key into a visual pixel delta for WAI-ARIA splitter keyboard control.
 * Returns `null` if the key does not represent a resize step.
 */
export function computeKeyboardStepDelta(
  key: string,
  shiftKey: boolean,
  layout: SplitterLayout,
  containerSize: number,
  isRtl = false,
): number | null {
  const step = shiftKey ? 64 : 16;
  if (layout === 'horizontal') {
    if (key === 'ArrowLeft') return -step;
    if (key === 'ArrowRight') return step;
  } else {
    if (key === 'ArrowUp') return -step;
    if (key === 'ArrowDown') return step;
  }
  const directionSign = layout === 'horizontal' && isRtl ? -1 : 1;
  if (key === 'Home') return -containerSize * directionSign;
  if (key === 'End') return containerSize * directionSign;
  return null;
}
