import {
  alpha,
  decomposeColor,
  hslToRgb,
  styled,
  type CSSObject,
  type Theme,
} from '@mui/material/styles';
import { gridClasses } from './gridClasses';
import type { GridDensity } from './types';

function toRgbChannels(color: string): [number, number, number] | null {
  try {
    const normalized = color.trim().startsWith('hsl') ? hslToRgb(color) : color;
    const parsed = decomposeColor(normalized);
    if (
      (parsed.type === 'rgb' || parsed.type === 'rgba') &&
      parsed.values.length >= 3
    ) {
      return [parsed.values[0], parsed.values[1], parsed.values[2]];
    }
    return null;
  } catch {
    return null;
  }
}

function formatPercent(ratio: number): string {
  const pct = Math.round(ratio * 1000) / 10;
  return `${pct}%`;
}

function isCssVarColor(color: string): boolean {
  return color.includes('var(');
}

function safeAlpha(color: string, opacity: number): string {
  const clamped = Math.max(0, Math.min(1, opacity));
  if (isCssVarColor(color)) {
    return `color-mix(in srgb, ${color} ${formatPercent(clamped)}, transparent)`;
  }
  try {
    return alpha(color, clamped);
  } catch {
    return color;
  }
}

/**
 * Alpha-composites `overlayColor` at `weight` (0..1) over an opaque `baseColor`
 * so sticky pinned columns & rows stay 100% opaque (preventing scrolling cell
 * bleed-through) while faithfully adapting to any Light/Dark MUI palette.
 * When either color is a CSS variable (e.g. MUI `createTheme({ cssVariables: true })`),
 * emits native CSS `color-mix(in srgb, ...)` instead of silently dropping the mix.
 */
export function blendOverSurface(
  baseColor: string,
  overlayColor: string,
  weight: number,
): string {
  const w = Math.max(0, Math.min(1, weight));
  const base = toRgbChannels(baseColor);
  const overlay = toRgbChannels(overlayColor);
  if (!base || !overlay) {
    if (isCssVarColor(baseColor) || isCssVarColor(overlayColor)) {
      return `color-mix(in srgb, ${baseColor} ${formatPercent(1 - w)}, ${overlayColor} ${formatPercent(w)})`;
    }
    return baseColor;
  }
  const r = Math.round(base[0] * (1 - w) + overlay[0] * w);
  const g = Math.round(base[1] * (1 - w) + overlay[1] * w);
  const b = Math.round(base[2] * (1 - w) + overlay[2] * w);
  return `rgb(${r}, ${g}, ${b})`;
}

export interface DataGridPaletteTokens {
  isDark: boolean;
  bg: string;
  surfaceSubtle: string;
  surfaceMuted: string;
  surfaceHover: string;
  aggregationBg: string;
  pinnedTopBg: string;
  pinnedBottomBg: string;
  rowBg: string;
  rowHoverBg: string;
  rowSelectedBg: string;
  rowSelectedHoverBg: string;
  rowEditingBg: string;
  cellRangeBg: string;
  cellRangePinnedBg: string;
  cellFillPreviewBg: string;
  cellFillPreviewPinnedBg: string;
  cellDragColumnBg: string;
  cellDragColumnPinnedBg: string;
  border: string;
  borderStrong: string;
  primary: string;
  primaryDark: string;
  primarySoftBg: string;
  primarySoftHoverBg: string;
  primaryBorder: string;
  error: string;
  errorSoftBg: string;
  errorText: string;
  success: string;
  textPrimary: string;
  textSecondary: string;
  textDisabled: string;
  actionIcon: string;
  overlayBg: string;
  skeletonBg: string;
  dragGhostShadow: string;
  pinnedRowShadowTop: string;
  pinnedRowShadowBottom: string;
  scrollShadowOpacity: string;
}

const dataGridPaletteCache = new WeakMap<Theme, DataGridPaletteTokens>();

/**
 * Computes semantic Light/Dark palette tokens from the active MUI Theme.
 * Cached in a module-level WeakMap keyed by Theme reference for O(1) lookups
 * across DataGridPro and all subcomponents.
 */
export function buildDataGridPalette(theme: Theme): DataGridPaletteTokens {
  const cached = dataGridPaletteCache.get(theme);
  if (cached) return cached;

  const isDark = theme.palette.mode === 'dark';
  const varsPalette = (theme as Theme & { vars?: { palette?: Theme['palette'] } })
    .vars?.palette;
  const pSrc = varsPalette ?? theme.palette;
  const bg = pSrc.background?.paper ?? theme.palette.background.paper;
  const primary = pSrc.primary?.main ?? theme.palette.primary.main;
  const primaryDark = pSrc.primary?.dark ?? theme.palette.primary.dark;
  const error = pSrc.error?.main ?? theme.palette.error.main;
  const success = pSrc.success?.main ?? theme.palette.success.main;
  const contrastOverlay = isDark ? '#FFFFFF' : '#0F172A';
  const neutralOverlay = isDark ? '#FFFFFF' : '#000000';

  const palette: DataGridPaletteTokens = {
    isDark,
    bg,
    surfaceSubtle: blendOverSurface(bg, contrastOverlay, isDark ? 0.035 : 0.02),
    surfaceMuted: blendOverSurface(bg, contrastOverlay, isDark ? 0.06 : 0.038),
    surfaceHover: blendOverSurface(bg, contrastOverlay, isDark ? 0.085 : 0.055),
    aggregationBg: blendOverSurface(bg, primary, isDark ? 0.12 : 0.055),
    pinnedTopBg: blendOverSurface(bg, contrastOverlay, isDark ? 0.045 : 0.025),
    pinnedBottomBg: blendOverSurface(bg, contrastOverlay, isDark ? 0.06 : 0.04),
    rowBg: bg,
    rowHoverBg: blendOverSurface(bg, neutralOverlay, isDark ? 0.065 : 0.04),
    rowSelectedBg: blendOverSurface(bg, primary, isDark ? 0.16 : 0.08),
    rowSelectedHoverBg: blendOverSurface(bg, primary, isDark ? 0.24 : 0.12),
    rowEditingBg: blendOverSurface(bg, primary, isDark ? 0.11 : 0.045),
    cellRangeBg: safeAlpha(primary, isDark ? 0.22 : 0.12),
    cellRangePinnedBg: blendOverSurface(bg, primary, isDark ? 0.22 : 0.12),
    cellFillPreviewBg: safeAlpha(primary, isDark ? 0.13 : 0.06),
    cellFillPreviewPinnedBg: blendOverSurface(bg, primary, isDark ? 0.13 : 0.06),
    cellDragColumnBg: safeAlpha(primary, isDark ? 0.1 : 0.04),
    cellDragColumnPinnedBg: blendOverSurface(bg, primary, isDark ? 0.12 : 0.06),
    border: pSrc.divider ?? theme.palette.divider,
    borderStrong: isDark
      ? 'rgba(255, 255, 255, 0.22)'
      : 'rgba(0, 0, 0, 0.16)',
    primary,
    primaryDark,
    primarySoftBg: safeAlpha(primary, isDark ? 0.16 : 0.08),
    primarySoftHoverBg: safeAlpha(primary, isDark ? 0.24 : 0.14),
    primaryBorder: safeAlpha(primary, isDark ? 0.45 : 0.32),
    error,
    errorSoftBg: safeAlpha(error, isDark ? 0.14 : 0.05),
    errorText: isDark
      ? (pSrc.error?.light ?? theme.palette.error.light)
      : (pSrc.error?.dark ?? theme.palette.error.dark),
    success,
    textPrimary: pSrc.text?.primary ?? theme.palette.text.primary,
    textSecondary: pSrc.text?.secondary ?? theme.palette.text.secondary,
    textDisabled: pSrc.text?.disabled ?? theme.palette.text.disabled,
    actionIcon: isDark ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.54)',
    overlayBg: safeAlpha(bg, isDark ? 0.9 : 0.94),
    skeletonBg: isDark ? 'rgba(255, 255, 255, 0.11)' : 'rgba(0, 0, 0, 0.08)',
    dragGhostShadow: isDark
      ? '0px 4px 12px rgba(0, 0, 0, 0.55), 0px 2px 4px rgba(0, 0, 0, 0.4)'
      : '0px 3px 5px -1px rgba(0, 0, 0, 0.2), 0px 6px 10px 0px rgba(0, 0, 0, 0.14)',
    pinnedRowShadowTop: isDark
      ? '0 2px 8px -1px rgba(0, 0, 0, 0.5), 0 1px 3px 0 rgba(0, 0, 0, 0.36)'
      : '0 2px 5px -1px rgba(0, 0, 0, 0.12), 0 1px 2px 0 rgba(0, 0, 0, 0.08)',
    pinnedRowShadowBottom: isDark
      ? '0 -2px 8px -1px rgba(0, 0, 0, 0.5), 0 -1px 3px 0 rgba(0, 0, 0, 0.36)'
      : '0 -2px 5px -1px rgba(0, 0, 0, 0.12), 0 -1px 2px 0 rgba(0, 0, 0, 0.08)',
    scrollShadowOpacity: isDark ? '0.42' : '0.11',
  };
  dataGridPaletteCache.set(theme, palette);
  return palette;
}

const dataGridThemeVarsCache = new WeakMap<Theme, Record<string, string>>();

/**
 * Computes O(1) CSS custom property tokens from the active MUI Theme.
 * Cached per Theme reference in a WeakMap and attached once on `GridRootStyles`
 * (`.MuiDataGrid-root`) so virtualized body rows & cells stay pure DOM + static
 * classes (zero per-cell Emotion runtime overhead) while adapting to host
 * Light/Dark palettes and supporting theme `styleOverrides` / `sx` customization.
 */
export function buildDataGridThemeVars(theme: Theme): Record<string, string> {
  const cached = dataGridThemeVarsCache.get(theme);
  if (cached) return cached;
  const p = buildDataGridPalette(theme);
  const vars: Record<string, string> = {
    '--DataGrid-containerBackground': p.bg,
    '--DataGrid-pinnedBackground': p.bg,
    '--DataGrid-rowBorderColor': p.border,
    '--DataGrid-cellOffsetMultiplier': '2',
    '--DataGrid-rowHoverBackground': p.rowHoverBg,
    '--DataGrid-rowSelectedBackground': p.rowSelectedBg,
    '--DataGrid-rowSelectedHoverBackground': p.rowSelectedHoverBg,
    '--DataGrid-focusOutlineColor': p.primary,
    '--DataGrid-focusOutlineDarkColor': p.primaryDark,
    '--DataGrid-focusShadowColor': safeAlpha(p.primary, p.isDark ? 0.34 : 0.16),
    '--DataGrid-editingRowBg': p.rowEditingBg,
    '--DataGrid-editingRowBorderColor': safeAlpha(p.primary, p.isDark ? 0.42 : 0.22),
    '--DataGrid-editingRowShadowColor': safeAlpha(p.primary, p.isDark ? 0.5 : 0.35),
    '--DataGrid-surfaceSubtle': p.surfaceSubtle,
    '--DataGrid-surfaceMuted': p.surfaceMuted,
    '--DataGrid-surfaceHover': p.surfaceHover,
    '--DataGrid-pinnedTopBg': p.pinnedTopBg,
    '--DataGrid-pinnedBottomBg': p.pinnedBottomBg,
    '--DataGrid-aggregationBg': p.aggregationBg,
    '--DataGrid-cellRangeBg': p.cellRangeBg,
    '--DataGrid-cellRangePinnedBg': p.cellRangePinnedBg,
    '--DataGrid-cellFillPreviewBg': p.cellFillPreviewBg,
    '--DataGrid-cellFillPreviewPinnedBg': p.cellFillPreviewPinnedBg,
    '--DataGrid-cellDragColumnBg': p.cellDragColumnBg,
    '--DataGrid-cellDragColumnPinnedBg': p.cellDragColumnPinnedBg,
    '--DataGrid-errorColor': p.error,
    '--DataGrid-errorShadowColor': safeAlpha(p.error, p.isDark ? 0.42 : 0.28),
    '--DataGrid-actionColor': p.actionIcon,
    '--DataGrid-textPrimary': p.textPrimary,
    '--DataGrid-textSecondary': p.textSecondary,
    '--DataGrid-disabledColor': p.textDisabled,
    '--DataGrid-checkboxHoverBg': safeAlpha(p.primary, p.isDark ? 0.16 : 0.04),
    '--DataGrid-dragHoverBg': safeAlpha(p.primary, p.isDark ? 0.18 : 0.06),
    '--DataGrid-scrollbarThumb': p.isDark
      ? 'rgba(255, 255, 255, 0.24)'
      : 'rgba(0, 0, 0, 0.2)',
    '--DataGrid-scrollbarThumbHover': p.isDark
      ? 'rgba(255, 255, 255, 0.4)'
      : 'rgba(0, 0, 0, 0.35)',
    '--DataGrid-scrollShadowColor': '0, 0, 0',
    '--DataGrid-scrollShadowOpacity': p.scrollShadowOpacity,
    '--DataGrid-pinnedRowShadowTop': p.pinnedRowShadowTop,
    '--DataGrid-pinnedRowShadowBottom': p.pinnedRowShadowBottom,
  };
  dataGridThemeVarsCache.set(theme, vars);
  return vars;
}

export interface GridRootOwnerState {
  autoHeight: boolean;
  height: number | string;
  density: GridDensity;
  cellPaddingX: number;
  fontSize: number;
}

/**
 * MUI X-aligned scoped root styled container (`name: 'MuiDataGrid'`, `slot: 'Root'`).
 * Hosts all high-frequency row/cell static rules in a single root stylesheet so:
 * 1. Virtualized rows/cells render as plain `<div>` nodes with zero per-cell Emotion cost.
 * 2. No rules leak into global CSS scope (safe alongside official `@mui/x-data-grid`).
 * 3. `createTheme({ components: { MuiDataGrid: { styleOverrides, defaultProps } } })`
 *    and instance `sx` / `className` / `style` work natively with predictable specificity.
 */
export const GridRootStyles = styled('div', {
  name: 'MuiDataGrid',
  slot: 'Root',
  overridesResolver: (_props, styles) =>
    [
      styles.main && { [`& .${gridClasses.main}`]: styles.main },
      styles.toolbarWrapper && {
        [`& .${gridClasses.toolbarWrapper}`]: styles.toolbarWrapper,
      },
      styles.toolbarContainer && {
        [`& .${gridClasses.toolbarContainer}`]: styles.toolbarContainer,
      },
      styles.rowGroupingBar && {
        [`& .${gridClasses.rowGroupingBar}`]: styles.rowGroupingBar,
      },
      styles.columnHeaders && {
        [`& .${gridClasses.columnHeaders}`]: styles.columnHeaders,
      },
      styles.columnHeaderRow && {
        [`& .${gridClasses.columnHeaderRow}`]: styles.columnHeaderRow,
      },
      styles.columnHeader && {
        [`& .${gridClasses.columnHeader}`]: styles.columnHeader,
      },
      styles.headerFilterRow && {
        [`& .${gridClasses.headerFilterRow}`]: styles.headerFilterRow,
      },
      styles.headerFilterCell && {
        [`& .${gridClasses.headerFilterCell}`]: styles.headerFilterCell,
      },
      styles.virtualScrollerRenderZone && {
        [`& .${gridClasses.virtualScrollerRenderZone}`]:
          styles.virtualScrollerRenderZone,
      },
      styles.row && { [`& .${gridClasses.row}`]: styles.row },
      styles.cell && { [`& .${gridClasses.cell}`]: styles.cell },
      styles.cellText && { [`& .${gridClasses.cellText}`]: styles.cellText },
      styles.actionsCell && {
        [`& .${gridClasses.actionsCell}`]: styles.actionsCell,
      },
      styles.detailPanel && {
        [`& .${gridClasses.detailPanel}`]: styles.detailPanel,
      },
      styles.pinnedRows && {
        [`& .${gridClasses.pinnedRows}`]: styles.pinnedRows,
      },
      styles.aggregationRow && {
        [`& .${gridClasses.aggregationRow}`]: styles.aggregationRow,
      },
      styles.aggregationCell && {
        [`& .${gridClasses.aggregationCell}`]: styles.aggregationCell,
      },
      styles.sidebar && { [`& .${gridClasses.sidebar}`]: styles.sidebar },
      styles.pivotPanel && {
        [`& .${gridClasses.pivotPanel}`]: styles.pivotPanel,
      },
      styles.listView && { [`& .${gridClasses.listView}`]: styles.listView },
      styles.overlay && { [`& .${gridClasses.overlay}`]: styles.overlay },
      styles.loadingOverlay && {
        [`& .${gridClasses.loadingOverlay}`]: styles.loadingOverlay,
      },
      styles.footerContainer && {
        [`& .${gridClasses.footerContainer}`]: styles.footerContainer,
      },
      styles.selectedRowCount && {
        [`& .${gridClasses.selectedRowCount}`]: styles.selectedRowCount,
      },
      styles.scrollShadow && {
        [`& .${gridClasses.scrollShadow}`]: styles.scrollShadow,
      },
      styles.root,
    ].filter(Boolean),
})<{ ownerState: GridRootOwnerState }>(({ theme, ownerState }) => {
  const themeVars = buildDataGridThemeVars(theme);
  const rootStyles: CSSObject = {
    ...themeVars,
    '--DataGrid-cellFontSize': `${ownerState.fontSize}px`,
    '--DataGrid-cellPaddingX': `${ownerState.cellPaddingX}px`,
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    height: ownerState.autoHeight ? 'auto' : ownerState.height,
    borderRadius: '4px',
    border: '1px solid var(--DataGrid-rowBorderColor, #E0E0E0)',
    overflow: 'hidden',
    backgroundColor: 'var(--DataGrid-containerBackground, #FFFFFF)',
    fontSize: '0.875rem',
    color: theme.palette.text.primary,
    boxSizing: 'border-box',

    '& .tabular-nums': {
      fontVariantNumeric: 'tabular-nums',
    },
    '& .font-mono-tabular': {
      fontFamily:
        "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
      fontVariantNumeric: 'tabular-nums',
    },

    [`& .${gridClasses.scrollShadow}`]: {
      '--color': 'var(--DataGrid-scrollShadowColor, 0, 0, 0)',
      '--opacity': 'var(--DataGrid-scrollShadowOpacity, 0.11)',
      position: 'absolute',
      top: 0,
      bottom: '-1px',
      width: '12px',
      pointerEvents: 'none',
      transition: 'opacity 150ms cubic-bezier(0.4, 0, 0.2, 1)',
    },
    [`& .${gridClasses.scrollShadowLeft}`]: {
      background:
        'linear-gradient(90deg, rgba(var(--color), var(--opacity)) 0%, rgba(var(--color), calc(var(--opacity) * 0.42)) 38%, rgba(var(--color), 0) 100%)',
    },
    [`& .${gridClasses.scrollShadowRight}`]: {
      background:
        'linear-gradient(270deg, rgba(var(--color), var(--opacity)) 0%, rgba(var(--color), calc(var(--opacity) * 0.42)) 38%, rgba(var(--color), 0) 100%)',
    },

    '& .datagrid-scroller::-webkit-scrollbar': {
      width: '8px',
      height: '8px',
    },
    '& .datagrid-scroller::-webkit-scrollbar-track': {
      background: 'transparent',
    },
    '& .datagrid-scroller::-webkit-scrollbar-thumb': {
      background: 'var(--DataGrid-scrollbarThumb, rgba(0, 0, 0, 0.2))',
      borderRadius: '4px',
    },
    '& .datagrid-scroller::-webkit-scrollbar-thumb:hover': {
      background: 'var(--DataGrid-scrollbarThumbHover, rgba(0, 0, 0, 0.35))',
    },

    [`& .${gridClasses.pinnedRowsTop}`]: {
      boxShadow:
        'var(--DataGrid-pinnedRowShadowTop, 0 2px 5px -1px rgba(0, 0, 0, 0.12), 0 1px 2px 0 rgba(0, 0, 0, 0.08))',
    },
    [`& .${gridClasses.pinnedRowsBottom}`]: {
      boxShadow:
        'var(--DataGrid-pinnedRowShadowBottom, 0 -2px 5px -1px rgba(0, 0, 0, 0.12), 0 -1px 2px 0 rgba(0, 0, 0, 0.08))',
    },

    /* Body & structural rows (class-driven without !important so sx / getRowClassName / styleOverrides work cleanly) */
    [`& .${gridClasses.row}`]: {
      position: 'relative',
      display: 'flex',
      width: '100%',
      backgroundColor: 'var(--DataGrid-containerBackground, #ffffff)',
      borderBottom: '1px solid var(--DataGrid-rowBorderColor, #e0e0e0)',
      boxSizing: 'border-box',
      contain: 'style',
    },
    [`& .${gridClasses.row}.${gridClasses.rowDynamicHeight}`]: {
      alignItems: 'stretch',
    },
    [`& .${gridClasses.row}.${gridClasses.rowClickable}`]: {
      cursor: 'pointer',
    },
    [`& .${gridClasses.row}:hover`]: {
      backgroundColor:
        'var(--DataGrid-rowHoverBackground, rgba(0, 0, 0, 0.04))',
    },
    [`& .${gridClasses.row}:hover .${gridClasses.cellPinned}`]: {
      backgroundColor:
        'var(--DataGrid-rowHoverBackground, rgba(0, 0, 0, 0.04))',
    },
    [`& .${gridClasses.row}.${gridClasses.selected}`]: {
      backgroundColor:
        'var(--DataGrid-rowSelectedBackground, rgba(25, 118, 210, 0.08))',
    },
    [`& .${gridClasses.row}.${gridClasses.selected} .${gridClasses.cellPinned}`]:
      {
        backgroundColor:
          'var(--DataGrid-rowSelectedBackground, rgba(25, 118, 210, 0.08))',
      },
    [`& .${gridClasses.row}.${gridClasses.selected}:hover, & .${gridClasses.row}.${gridClasses.selected}:hover .${gridClasses.cellPinned}`]:
      {
        backgroundColor:
          'var(--DataGrid-rowSelectedHoverBackground, rgba(25, 118, 210, 0.12))',
      },
    [`& .${gridClasses.row}.${gridClasses.rowDragging}, & .${gridClasses.row}.${gridClasses.rowDragging} .${gridClasses.cellPinned}`]:
      {
        backgroundColor:
          'var(--DataGrid-rowSelectedBackground, rgba(25, 118, 210, 0.08))',
      },
    [`& .${gridClasses.row}.${gridClasses.rowEditing}, & .${gridClasses.row}.${gridClasses.rowEditing}:hover, & .${gridClasses.row}.${gridClasses.rowEditing} .${gridClasses.cellPinned}, & .${gridClasses.row}.${gridClasses.rowEditing}:hover .${gridClasses.cellPinned}`]:
      {
        backgroundColor: 'var(--DataGrid-editingRowBg, #f5f9ff)',
      },
    [`& .${gridClasses.row}.${gridClasses.rowEditing}`]: {
      boxShadow:
        'inset 0 1px 0 0 var(--DataGrid-editingRowShadowColor, rgba(25, 118, 210, 0.35)), inset 0 -1px 0 0 var(--DataGrid-editingRowShadowColor, rgba(25, 118, 210, 0.35))',
    },
    [`& .${gridClasses.row}.${gridClasses.rowDropBefore}`]: {
      boxShadow:
        'inset 0 2px 0 0 var(--DataGrid-focusOutlineColor, #1976d2)',
    },
    [`& .${gridClasses.row}.${gridClasses.rowDropAfter}`]: {
      boxShadow:
        'inset 0 -2px 0 0 var(--DataGrid-focusOutlineColor, #1976d2)',
    },
    [`& .${gridClasses.row}.${gridClasses.rowPinnedTop}, & .${gridClasses.row}.${gridClasses.rowPinnedTop}:hover, & .${gridClasses.row}.${gridClasses.rowPinnedTop} .${gridClasses.cellPinned}, & .${gridClasses.row}.${gridClasses.rowPinnedTop}:hover .${gridClasses.cellPinned}`]:
      {
        backgroundColor:
          'var(--DataGrid-pinnedTopBg, var(--DataGrid-containerBackground, #ffffff))',
      },
    [`& .${gridClasses.row}.${gridClasses.rowPinnedBottom}, & .${gridClasses.row}.${gridClasses.rowPinnedBottom}:hover, & .${gridClasses.row}.${gridClasses.rowPinnedBottom} .${gridClasses.cellPinned}, & .${gridClasses.row}.${gridClasses.rowPinnedBottom}:hover .${gridClasses.cellPinned}`]:
      {
        backgroundColor:
          'var(--DataGrid-pinnedBottomBg, var(--DataGrid-containerBackground, #ffffff))',
      },
    [`& .${gridClasses.row}.${gridClasses.rowAggregation}, & .${gridClasses.row}.${gridClasses.rowAggregation}:hover, & .${gridClasses.row}.${gridClasses.rowAggregation} .${gridClasses.cellPinned}, & .${gridClasses.row}.${gridClasses.rowAggregation}:hover .${gridClasses.cellPinned}`]:
      {
        backgroundColor:
          'var(--DataGrid-aggregationBg, var(--DataGrid-containerBackground, #ffffff))',
      },
    [`& .${gridClasses.row}.${gridClasses.rowTreeGroup}, & .${gridClasses.row}.${gridClasses.rowTreeGroup} .${gridClasses.cellPinned}`]:
      {
        backgroundColor:
          'var(--DataGrid-surfaceSubtle, var(--DataGrid-containerBackground, #ffffff))',
      },
    [`& .${gridClasses.row}.${gridClasses.rowTreeGroup}[data-tree-depth="0"], & .${gridClasses.row}.${gridClasses.rowTreeGroup}[data-tree-depth="0"] .${gridClasses.cellPinned}`]:
      {
        backgroundColor:
          'var(--DataGrid-surfaceMuted, var(--DataGrid-containerBackground, #ffffff))',
      },
    [`& .${gridClasses.row}.${gridClasses.rowTreeGroup}:hover, & .${gridClasses.row}.${gridClasses.rowTreeGroup}:hover .${gridClasses.cellPinned}`]:
      {
        backgroundColor:
          'var(--DataGrid-surfaceHover, var(--DataGrid-rowHoverBackground, rgba(0, 0, 0, 0.04)))',
      },
    [`& .${gridClasses.row}.${gridClasses.rowSkeleton}, & .${gridClasses.row}.${gridClasses.rowSkeleton}:hover`]:
      {
        backgroundColor: 'var(--DataGrid-containerBackground, #ffffff)',
      },

    /* Body cells (visual defaults via CSS classes so cellClassName / getCellClassName / sx / styleOverrides win cleanly) */
    [`& .${gridClasses.cell}`]: {
      display: 'flex',
      alignItems: 'center',
      height: '100%',
      paddingTop: 0,
      paddingBottom: 0,
      paddingLeft: 'var(--DataGrid-cellPaddingX, 10px)',
      paddingRight: 'var(--DataGrid-cellPaddingX, 10px)',
      overflow: 'hidden',
      boxSizing: 'border-box',
    },
    [`& .${gridClasses.cell}.${gridClasses.cellTextLeft}`]: {
      justifyContent: 'flex-start',
    },
    [`& .${gridClasses.cell}.${gridClasses.cellTextCenter}`]: {
      justifyContent: 'center',
    },
    [`& .${gridClasses.cell}.${gridClasses.cellTextRight}`]: {
      justifyContent: 'flex-end',
    },
    [`& .${gridClasses.cell}.${gridClasses.cellUtility}`]: {
      paddingLeft: 0,
      paddingRight: 0,
      justifyContent: 'center',
    },
    [`& .${gridClasses.rowDynamicHeight} .${gridClasses.cell}`]: {
      height: 'auto',
      paddingTop: '8px',
      paddingBottom: '8px',
    },
    [`& .${gridClasses.rowDynamicHeight} .${gridClasses.cellUtility}, & .${gridClasses.rowDynamicHeight} .${gridClasses.cellEditing}`]:
      {
        paddingTop: 0,
        paddingBottom: 0,
      },
    [`& .${gridClasses.cell}.${gridClasses.cellWithRightBorder}`]: {
      borderRight: '1px solid var(--DataGrid-rowBorderColor, #e0e0e0)',
    },
    [`& .${gridClasses.cell}.${gridClasses.cellWithLeftBorder}`]: {
      borderLeft: '1px solid var(--DataGrid-rowBorderColor, #e0e0e0)',
    },
    [`& .${gridClasses.cell}.${gridClasses.cellPinnedBoundary}, & .${gridClasses.cell}.${gridClasses.cellFillHandleCorner}`]:
      {
        overflow: 'visible',
      },
    [`&[data-cell-selection="true"] .${gridClasses.cell}:not(.${gridClasses.cellEditing})`]:
      {
        userSelect: 'none',
      },
    [`& .${gridClasses.cell}.${gridClasses.cellPinned}`]: {
      position: 'sticky',
      zIndex: 5,
      backgroundColor:
        'var(--DataGrid-pinnedBackground, var(--DataGrid-containerBackground, #ffffff))',
    },
    [`& .${gridClasses.cell}.${gridClasses.cellColumnDragging}`]: {
      backgroundColor: 'var(--DataGrid-cellDragColumnBg)',
    },
    [`& .${gridClasses.cell}.${gridClasses.cellPinned}.${gridClasses.cellColumnDragging}`]:
      {
        backgroundColor: 'var(--DataGrid-cellDragColumnPinnedBg)',
      },
    [`& .${gridClasses.cell}.${gridClasses.cellRowSpanAnchor}`]: {
      position: 'relative',
      zIndex: 2,
      alignSelf: 'flex-start',
      backgroundColor: 'var(--DataGrid-containerBackground, #ffffff)',
      borderRight: '1px solid var(--DataGrid-rowBorderColor, #e0e0e0)',
      borderLeft: '1px solid var(--DataGrid-rowBorderColor, #e0e0e0)',
      borderBottom: '1px solid var(--DataGrid-rowBorderColor, #e0e0e0)',
    },
    [`& .${gridClasses.cell}.${gridClasses.cellPinned}.${gridClasses.cellRowSpanAnchor}`]:
      {
        position: 'sticky',
        zIndex: 5,
        backgroundColor:
          'var(--DataGrid-pinnedBackground, var(--DataGrid-containerBackground, #ffffff))',
      },
    [`& .${gridClasses.cell}.${gridClasses.cellFillPreview}`]: {
      position: 'relative',
      zIndex: 1,
      backgroundColor: 'var(--DataGrid-cellFillPreviewBg)',
    },
    [`& .${gridClasses.cell}.${gridClasses.cellPinned}.${gridClasses.cellFillPreview}`]:
      {
        position: 'sticky',
        zIndex: 5,
        backgroundColor: 'var(--DataGrid-cellFillPreviewPinnedBg)',
      },
    [`& .${gridClasses.cell}.${gridClasses.cellRangeSelected}`]: {
      position: 'relative',
      zIndex: 1,
      backgroundColor: 'var(--DataGrid-cellRangeBg)',
    },
    [`& .${gridClasses.cell}.${gridClasses.cellPinned}.${gridClasses.cellRangeSelected}`]:
      {
        position: 'sticky',
        zIndex: 5,
        backgroundColor: 'var(--DataGrid-cellRangePinnedBg)',
      },
    [`& .${gridClasses.cell}.${gridClasses.cellFillHandleCorner}`]: {
      position: 'relative',
      zIndex: 3,
    },
    [`& .${gridClasses.cell}.${gridClasses.cellPinned}.${gridClasses.cellFillHandleCorner}`]:
      {
        position: 'sticky',
        zIndex: 7,
      },
    [`& .${gridClasses.cell}.${gridClasses.cellEditing}`]: {
      position: 'relative',
      zIndex: 1,
      backgroundColor: 'var(--DataGrid-containerBackground, #ffffff)',
    },
    [`& .${gridClasses.cell}.${gridClasses.cellPinned}.${gridClasses.cellEditing}`]:
      {
        position: 'sticky',
        zIndex: 6,
        backgroundColor:
          'var(--DataGrid-pinnedBackground, var(--DataGrid-containerBackground, #ffffff))',
      },

    [`& .${gridClasses.cellText}`]: {
      display: 'block',
      minWidth: 0,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      fontSize: 'var(--DataGrid-cellFontSize, 14px)',
      color: 'var(--DataGrid-textPrimary, rgba(0, 0, 0, 0.87))',
      lineHeight: 1.43,
    },
    [`& .${gridClasses.cellTextWrap}`]: {
      whiteSpace: 'normal',
      wordBreak: 'break-word',
      lineHeight: 1.45,
    },
    [`& .${gridClasses.cellTextLocked}`]: {
      color: 'var(--DataGrid-textSecondary, rgba(0, 0, 0, 0.6))',
    },
    [`& .${gridClasses.cellTextTabular}`]: {
      fontVariantNumeric: 'tabular-nums',
    },
    [`& .${gridClasses.cell}:not(.${gridClasses.cellEditing}):focus, & .${gridClasses.cell}:not(.${gridClasses.cellEditing}):focus-within`]:
      {
        outline: 'solid var(--DataGrid-focusOutlineColor, #1976d2) 1px',
        outlineOffset: '-1px',
      },
    [`& .${gridClasses.cellEditingCell}`]: {
      outline: '2px solid var(--DataGrid-focusOutlineColor, #1976d2)',
      outlineOffset: '-2px',
      boxShadow:
        '0 1px 4px var(--DataGrid-focusShadowColor, rgba(25, 118, 210, 0.16))',
    },
    [`& .${gridClasses.cellEditingCell}:has([data-edit-error="true"])`]: {
      outline: '2px solid var(--DataGrid-errorColor, #d32f2f)',
      boxShadow:
        '0 1px 6px var(--DataGrid-errorShadowColor, rgba(211, 47, 47, 0.28))',
    },
    [`& .${gridClasses.cellEditingRow}`]: {
      backgroundColor: 'var(--DataGrid-editingRowBg, #ffffff)',
      boxShadow:
        'inset 0 0 0 1px var(--DataGrid-editingRowBorderColor, rgba(25, 118, 210, 0.22))',
    },
    [`& .${gridClasses.cellEditingRow}:has([data-edit-error="true"])`]: {
      outline: '2px solid var(--DataGrid-errorColor, #d32f2f)',
      outlineOffset: '-2px',
      boxShadow:
        '0 1px 6px var(--DataGrid-errorShadowColor, rgba(211, 47, 47, 0.28))',
    },
    [`& .${gridClasses.cellEditingRow}:focus-within`]: {
      zIndex: 3,
      outline: '2px solid var(--DataGrid-focusOutlineColor, #1976d2)',
      outlineOffset: '-2px',
      boxShadow:
        '0 1px 4px var(--DataGrid-focusShadowColor, rgba(25, 118, 210, 0.16))',
    },
    [`& .${gridClasses.cellEditingRow}:focus-within:has([data-edit-error="true"])`]:
      {
        outline: '2px solid var(--DataGrid-errorColor, #d32f2f)',
        boxShadow:
          '0 1px 6px var(--DataGrid-errorShadowColor, rgba(211, 47, 47, 0.28))',
      },
    [`& .${gridClasses.cellInner}`]: {
      display: 'flex',
      alignItems: 'center',
      width: '100%',
      height: '100%',
      minWidth: 0,
      overflow: 'hidden',
    },
    [`& .${gridClasses.actionsCell}`]: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: '2px',
    },
    [`& .${gridClasses.actionBtn}`]: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: '28px',
      height: '28px',
      padding: 0,
      border: 0,
      borderRadius: '50%',
      background: 'transparent',
      color: 'var(--DataGrid-actionColor, rgba(0, 0, 0, 0.54))',
      cursor: 'pointer',
      transition:
        'background-color 120ms cubic-bezier(0.4, 0, 0.2, 1), color 120ms cubic-bezier(0.4, 0, 0.2, 1)',
    },
    [`& .${gridClasses.actionBtn}:hover:not(:disabled)`]: {
      backgroundColor:
        'var(--DataGrid-rowHoverBackground, rgba(0, 0, 0, 0.04))',
      color: 'var(--DataGrid-focusOutlineColor, #1976d2)',
    },
    '& .MuiDataGrid-actionBtn--primary': {
      color: 'var(--DataGrid-focusOutlineColor, #1976d2)',
    },
    '& .MuiDataGrid-actionBtn--primary:hover:not(:disabled)': {
      color: 'var(--DataGrid-focusOutlineDarkColor, #1565c0)',
    },
    '& .MuiDataGrid-actionBtn--error:hover:not(:disabled)': {
      color: 'var(--DataGrid-errorColor, #d32f2f)',
    },
    [`& .${gridClasses.actionBtn}:disabled`]: {
      color: 'var(--DataGrid-disabledColor, rgba(0, 0, 0, 0.26))',
      cursor: 'default',
    },
    [`& .${gridClasses.detailToggleBtn}`]: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: '30px',
      height: '30px',
      padding: 0,
      border: 0,
      borderRadius: '50%',
      background: 'transparent',
      color: 'var(--DataGrid-actionColor, rgba(0, 0, 0, 0.54))',
      cursor: 'pointer',
      transition:
        'background-color 120ms cubic-bezier(0.4, 0, 0.2, 1), color 120ms cubic-bezier(0.4, 0, 0.2, 1)',
    },
    [`& .${gridClasses.detailToggleBtn}:hover`]: {
      backgroundColor:
        'var(--DataGrid-rowHoverBackground, rgba(0, 0, 0, 0.04))',
    },
    [`& .${gridClasses.detailToggleBtn}[aria-expanded="true"]`]: {
      color: 'var(--DataGrid-focusOutlineColor, #1976d2)',
    },
    [`& .${gridClasses.detailToggleIcon}`]: {
      width: '20px',
      height: '20px',
      fill: 'currentColor',
      transition: 'transform 180ms cubic-bezier(0.4, 0, 0.2, 1)',
    },
    [`& .${gridClasses.detailToggleBtn}[aria-expanded="true"] .${gridClasses.detailToggleIcon}`]:
      {
        transform: 'rotate(90deg)',
      },
    [`& .${gridClasses.checkboxWrap}`]: {
      position: 'relative',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: '38px',
      height: '38px',
      borderRadius: '50%',
      cursor: 'pointer',
      color: 'var(--DataGrid-actionColor, rgba(0, 0, 0, 0.6))',
      transition: 'background-color 120ms cubic-bezier(0.4, 0, 0.2, 1)',
    },
    [`& .${gridClasses.checkboxWrap}:hover`]: {
      backgroundColor:
        'var(--DataGrid-checkboxHoverBg, rgba(25, 118, 210, 0.04))',
    },
    '& .MuiDataGrid-checkboxWrap--disabled': {
      color: 'var(--DataGrid-disabledColor, rgba(0, 0, 0, 0.22))',
      cursor: 'default',
    },
    '& .MuiDataGrid-checkboxWrap--disabled:hover': {
      backgroundColor: 'transparent',
    },
    '& .MuiDataGrid-checkboxWrap--checked': {
      color: 'var(--DataGrid-focusOutlineColor, #1976d2)',
    },
    [`& .${gridClasses.checkboxInput}`]: {
      position: 'absolute',
      inset: 0,
      width: '100%',
      height: '100%',
      margin: 0,
      opacity: 0,
      cursor: 'inherit',
    },
    [`& .${gridClasses.checkboxSvg}`]: {
      width: '22px',
      height: '22px',
      fill: 'currentColor',
      pointerEvents: 'none',
    },
    [`& .${gridClasses.dragHandle}`]: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: '32px',
      height: '32px',
      borderRadius: '4px',
      color: 'var(--DataGrid-actionColor, rgba(0, 0, 0, 0.45))',
      cursor: 'grab',
    },
    [`& .${gridClasses.dragHandle}:active`]: {
      cursor: 'grabbing',
    },
    [`& .${gridClasses.dragHandle}:hover`]: {
      color: 'var(--DataGrid-focusOutlineColor, #1976d2)',
      backgroundColor:
        'var(--DataGrid-dragHoverBg, rgba(25, 118, 210, 0.06))',
    },
    '& .MuiDataGrid-dragHandle--disabled': {
      color: 'var(--DataGrid-disabledColor, rgba(0, 0, 0, 0.22))',
      cursor: 'not-allowed',
    },
    '& .MuiDataGrid-dragHandle--disabled:hover, & .MuiDataGrid-dragHandle--disabled:active':
      {
        color: 'var(--DataGrid-disabledColor, rgba(0, 0, 0, 0.22))',
        backgroundColor: 'transparent',
        cursor: 'not-allowed',
      },

    '@media print': {
      height: 'auto !important',
      overflow: 'visible !important',
      border: 'none !important',
      [`& .${gridClasses.toolbarWrapper}, & .${gridClasses.footerContainer}`]: {
        display: 'none !important',
      },
      '& .datagrid-scroller': {
        overflow: 'visible !important',
      },
    },
  };
  return rootStyles;
});
