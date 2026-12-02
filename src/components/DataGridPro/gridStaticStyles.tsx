import React from 'react';
import GlobalStyles from '@mui/material/GlobalStyles';
import {
  alpha,
  decomposeColor,
  hslToRgb,
  type Theme,
} from '@mui/material/styles';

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

/**
 * Alpha-composites `overlayColor` at `weight` (0..1) over an opaque `baseColor`
 * so sticky pinned columns & rows stay 100% opaque (preventing scrolling cell
 * bleed-through) while faithfully adapting to any Light/Dark MUI palette.
 */
export function blendOverSurface(
  baseColor: string,
  overlayColor: string,
  weight: number,
): string {
  const base = toRgbChannels(baseColor);
  const overlay = toRgbChannels(overlayColor);
  if (!base || !overlay) {
    return baseColor;
  }
  const w = Math.max(0, Math.min(1, weight));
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
 * across DataGridPro and all 16 subcomponents.
 */
export function buildDataGridPalette(theme: Theme): DataGridPaletteTokens {
  const cached = dataGridPaletteCache.get(theme);
  if (cached) return cached;

  const isDark = theme.palette.mode === 'dark';
  const bg = theme.palette.background.paper;
  const primary = theme.palette.primary.main;
  const primaryDark = theme.palette.primary.dark;
  const error = theme.palette.error.main;
  const success = theme.palette.success.main;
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
    cellRangeBg: alpha(primary, isDark ? 0.22 : 0.12),
    cellRangePinnedBg: blendOverSurface(bg, primary, isDark ? 0.22 : 0.12),
    cellFillPreviewBg: alpha(primary, isDark ? 0.13 : 0.06),
    cellFillPreviewPinnedBg: blendOverSurface(bg, primary, isDark ? 0.13 : 0.06),
    cellDragColumnBg: alpha(primary, isDark ? 0.1 : 0.04),
    cellDragColumnPinnedBg: blendOverSurface(bg, primary, isDark ? 0.12 : 0.06),
    border: theme.palette.divider,
    borderStrong: isDark
      ? 'rgba(255, 255, 255, 0.22)'
      : 'rgba(0, 0, 0, 0.16)',
    primary,
    primaryDark,
    primarySoftBg: alpha(primary, isDark ? 0.16 : 0.08),
    primarySoftHoverBg: alpha(primary, isDark ? 0.24 : 0.14),
    primaryBorder: alpha(primary, isDark ? 0.45 : 0.32),
    error,
    errorSoftBg: alpha(error, isDark ? 0.14 : 0.05),
    errorText: isDark ? theme.palette.error.light : theme.palette.error.dark,
    success,
    textPrimary: theme.palette.text.primary,
    textSecondary: theme.palette.text.secondary,
    textDisabled: theme.palette.text.disabled,
    actionIcon: isDark ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.54)',
    overlayBg: alpha(bg, isDark ? 0.9 : 0.94),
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
 * Cached per Theme reference in a WeakMap and attached once on `.MuiDataGrid-root`
 * so virtualized body rows & cells stay pure DOM + static classes (zero per-cell
 * Emotion runtime overhead) while adapting to host Light/Dark palettes.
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
    '--DataGrid-focusShadowColor': alpha(p.primary, p.isDark ? 0.34 : 0.16),
    '--DataGrid-editingRowBg': p.rowEditingBg,
    '--DataGrid-editingRowBorderColor': alpha(p.primary, p.isDark ? 0.42 : 0.22),
    '--DataGrid-errorColor': p.error,
    '--DataGrid-errorShadowColor': alpha(p.error, p.isDark ? 0.42 : 0.28),
    '--DataGrid-actionColor': p.actionIcon,
    '--DataGrid-textPrimary': p.textPrimary,
    '--DataGrid-textSecondary': p.textSecondary,
    '--DataGrid-disabledColor': p.textDisabled,
    '--DataGrid-checkboxHoverBg': alpha(p.primary, p.isDark ? 0.16 : 0.04),
    '--DataGrid-dragHoverBg': alpha(p.primary, p.isDark ? 0.18 : 0.06),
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

/**
 * Module-level constant GlobalStyles element injected once via Emotion's
 * useInsertionEffect before first paint. Zero per-row/cell runtime cost and
 * requires no manual CSS import from host applications.
 */
export const DATA_GRID_STATIC_STYLES = (
  <GlobalStyles
    styles={{
      '.tabular-nums': {
        fontVariantNumeric: 'tabular-nums',
      },
      '.font-mono-tabular': {
        fontFamily:
          "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
        fontVariantNumeric: 'tabular-nums',
      },
      ':where(.MuiDataGrid-root)': {
        '--DataGrid-containerBackground': '#ffffff',
        '--DataGrid-rowBorderColor': 'rgba(224, 224, 224, 1)',
        '--DataGrid-cellOffsetMultiplier': 2,
        '--DataGrid-pinnedBackground': '#ffffff',
        '--DataGrid-rowHoverBackground': 'rgba(0, 0, 0, 0.04)',
        '--DataGrid-rowSelectedBackground': 'rgba(25, 118, 210, 0.08)',
        '--DataGrid-rowSelectedHoverBackground': 'rgba(25, 118, 210, 0.12)',
        '--DataGrid-focusOutlineColor': '#1976d2',
      },
      '.MuiDataGrid-scrollShadow': {
        '--color': 'var(--DataGrid-scrollShadowColor, 0, 0, 0)',
        '--opacity': 'var(--DataGrid-scrollShadowOpacity, 0.11)',
        position: 'absolute',
        top: 0,
        bottom: '-1px',
        width: '12px',
        pointerEvents: 'none',
        transition: 'opacity 150ms cubic-bezier(0.4, 0, 0.2, 1)',
      },
      '.MuiDataGrid-scrollShadow--left': {
        background:
          'linear-gradient(90deg, rgba(var(--color), var(--opacity)) 0%, rgba(var(--color), calc(var(--opacity) * 0.42)) 38%, rgba(var(--color), 0) 100%)',
      },
      '.MuiDataGrid-scrollShadow--right': {
        background:
          'linear-gradient(270deg, rgba(var(--color), var(--opacity)) 0%, rgba(var(--color), calc(var(--opacity) * 0.42)) 38%, rgba(var(--color), 0) 100%)',
      },
      '.datagrid-scroller::-webkit-scrollbar': {
        width: '8px',
        height: '8px',
      },
      '.datagrid-scroller::-webkit-scrollbar-track': {
        background: 'transparent',
      },
      '.datagrid-scroller::-webkit-scrollbar-thumb': {
        background: 'var(--DataGrid-scrollbarThumb, rgba(0, 0, 0, 0.2))',
        borderRadius: '4px',
      },
      '.datagrid-scroller::-webkit-scrollbar-thumb:hover': {
        background: 'var(--DataGrid-scrollbarThumbHover, rgba(0, 0, 0, 0.35))',
      },
      '.MuiDataGrid-pinnedRows--top': {
        boxShadow:
          'var(--DataGrid-pinnedRowShadowTop, 0 2px 5px -1px rgba(0, 0, 0, 0.12), 0 1px 2px 0 rgba(0, 0, 0, 0.08))',
      },
      '.MuiDataGrid-pinnedRows--bottom': {
        boxShadow:
          'var(--DataGrid-pinnedRowShadowBottom, 0 -2px 5px -1px rgba(0, 0, 0, 0.12), 0 -1px 2px 0 rgba(0, 0, 0, 0.08))',
      },
      '.MuiDataGrid-row': {
        position: 'relative',
        display: 'flex',
        width: '100%',
        borderBottom: '1px solid var(--DataGrid-rowBorderColor, #e0e0e0)',
        boxSizing: 'border-box',
        contain: 'style',
      },
      '.MuiDataGrid-row:hover': {
        backgroundColor:
          'var(--row-hover-bg, var(--DataGrid-rowHoverBackground, rgba(0, 0, 0, 0.04))) !important',
      },
      '.MuiDataGrid-row:hover .MuiDataGrid-cell--pinned': {
        backgroundColor:
          'var(--row-hover-bg, var(--DataGrid-rowHoverBackground, rgba(0, 0, 0, 0.04))) !important',
      },
      '.MuiDataGrid-cell': {
        display: 'flex',
        alignItems: 'center',
        boxSizing: 'border-box',
      },
      '.MuiDataGrid-cellText': {
        display: 'block',
        minWidth: 0,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        fontSize: 'var(--DataGrid-cellFontSize, 14px)',
        color: 'var(--DataGrid-textPrimary, rgba(0, 0, 0, 0.87))',
        lineHeight: 1.43,
      },
      '.MuiDataGrid-cellText--wrap': {
        whiteSpace: 'normal',
        wordBreak: 'break-word',
        lineHeight: 1.45,
      },
      '.MuiDataGrid-cellText--locked': {
        color: 'var(--DataGrid-textSecondary, rgba(0, 0, 0, 0.6))',
      },
      '.MuiDataGrid-cellText--tabular': {
        fontVariantNumeric: 'tabular-nums',
      },
      '.MuiDataGrid-cell:not(.MuiDataGrid-cell--editing):focus, .MuiDataGrid-cell:not(.MuiDataGrid-cell--editing):focus-within':
        {
          outline: 'solid var(--DataGrid-focusOutlineColor, #1976d2) 1px',
          outlineOffset: '-1px',
        },
      '.MuiDataGrid-cell--editing-cell': {
        outline: '2px solid var(--DataGrid-focusOutlineColor, #1976d2)',
        outlineOffset: '-2px',
        boxShadow:
          '0 1px 4px var(--DataGrid-focusShadowColor, rgba(25, 118, 210, 0.16))',
      },
      '.MuiDataGrid-cell--editing-cell:has([data-edit-error="true"])': {
        outline: '2px solid var(--DataGrid-errorColor, #d32f2f)',
        boxShadow:
          '0 1px 6px var(--DataGrid-errorShadowColor, rgba(211, 47, 47, 0.28))',
      },
      '.MuiDataGrid-cell--editing-row': {
        backgroundColor: 'var(--DataGrid-editingRowBg, #ffffff)',
        boxShadow:
          'inset 0 0 0 1px var(--DataGrid-editingRowBorderColor, rgba(25, 118, 210, 0.22))',
      },
      '.MuiDataGrid-cell--editing-row:has([data-edit-error="true"])': {
        outline: '2px solid var(--DataGrid-errorColor, #d32f2f)',
        outlineOffset: '-2px',
        boxShadow:
          '0 1px 6px var(--DataGrid-errorShadowColor, rgba(211, 47, 47, 0.28))',
      },
      '.MuiDataGrid-cell--editing-row:focus-within': {
        zIndex: 3,
        outline: '2px solid var(--DataGrid-focusOutlineColor, #1976d2)',
        outlineOffset: '-2px',
        boxShadow:
          '0 1px 4px var(--DataGrid-focusShadowColor, rgba(25, 118, 210, 0.16))',
      },
      '.MuiDataGrid-cell--editing-row:focus-within:has([data-edit-error="true"])':
        {
          outline: '2px solid var(--DataGrid-errorColor, #d32f2f)',
          boxShadow:
            '0 1px 6px var(--DataGrid-errorShadowColor, rgba(211, 47, 47, 0.28))',
        },
      '.MuiDataGrid-cellInner': {
        display: 'flex',
        alignItems: 'center',
        width: '100%',
        height: '100%',
        minWidth: 0,
        overflow: 'hidden',
      },
      '.MuiDataGrid-actionsCell': {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '2px',
      },
      '.MuiDataGrid-actionBtn': {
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
      '.MuiDataGrid-actionBtn:hover:not(:disabled)': {
        backgroundColor:
          'var(--DataGrid-rowHoverBackground, rgba(0, 0, 0, 0.04))',
        color: 'var(--DataGrid-focusOutlineColor, #1976d2)',
      },
      '.MuiDataGrid-actionBtn--primary': {
        color: 'var(--DataGrid-focusOutlineColor, #1976d2)',
      },
      '.MuiDataGrid-actionBtn--primary:hover:not(:disabled)': {
        color: 'var(--DataGrid-focusOutlineDarkColor, #1565c0)',
      },
      '.MuiDataGrid-actionBtn--error:hover:not(:disabled)': {
        color: 'var(--DataGrid-errorColor, #d32f2f)',
      },
      '.MuiDataGrid-actionBtn:disabled': {
        color: 'var(--DataGrid-disabledColor, rgba(0, 0, 0, 0.26))',
        cursor: 'default',
      },
      '.MuiDataGrid-detailToggleBtn': {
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
      '.MuiDataGrid-detailToggleBtn:hover': {
        backgroundColor:
          'var(--DataGrid-rowHoverBackground, rgba(0, 0, 0, 0.04))',
      },
      '.MuiDataGrid-detailToggleBtn[aria-expanded="true"]': {
        color: 'var(--DataGrid-focusOutlineColor, #1976d2)',
      },
      '.MuiDataGrid-detailToggleIcon': {
        width: '20px',
        height: '20px',
        fill: 'currentColor',
        transition: 'transform 180ms cubic-bezier(0.4, 0, 0.2, 1)',
      },
      '.MuiDataGrid-detailToggleBtn[aria-expanded="true"] .MuiDataGrid-detailToggleIcon':
        {
          transform: 'rotate(90deg)',
        },
      '.MuiDataGrid-checkboxWrap': {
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
      '.MuiDataGrid-checkboxWrap:hover': {
        backgroundColor:
          'var(--DataGrid-checkboxHoverBg, rgba(25, 118, 210, 0.04))',
      },
      '.MuiDataGrid-checkboxWrap--disabled': {
        color: 'var(--DataGrid-disabledColor, rgba(0, 0, 0, 0.22))',
        cursor: 'default',
      },
      '.MuiDataGrid-checkboxWrap--disabled:hover': {
        backgroundColor: 'transparent',
      },
      '.MuiDataGrid-checkboxWrap--checked': {
        color: 'var(--DataGrid-focusOutlineColor, #1976d2)',
      },
      '.MuiDataGrid-checkboxInput': {
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        margin: 0,
        opacity: 0,
        cursor: 'inherit',
      },
      '.MuiDataGrid-checkboxSvg': {
        width: '22px',
        height: '22px',
        fill: 'currentColor',
        pointerEvents: 'none',
      },
      '.MuiDataGrid-dragHandle': {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '32px',
        height: '32px',
        borderRadius: '4px',
        color: 'var(--DataGrid-actionColor, rgba(0, 0, 0, 0.45))',
        cursor: 'grab',
      },
      '.MuiDataGrid-dragHandle:active': {
        cursor: 'grabbing',
      },
      '.MuiDataGrid-dragHandle:hover': {
        color: 'var(--DataGrid-focusOutlineColor, #1976d2)',
        backgroundColor:
          'var(--DataGrid-dragHoverBg, rgba(25, 118, 210, 0.06))',
      },
      '.MuiDataGrid-dragHandle--disabled': {
        color: 'var(--DataGrid-disabledColor, rgba(0, 0, 0, 0.22))',
        cursor: 'not-allowed',
      },
      '.MuiDataGrid-dragHandle--disabled:hover, .MuiDataGrid-dragHandle--disabled:active':
        {
          color: 'var(--DataGrid-disabledColor, rgba(0, 0, 0, 0.22))',
          backgroundColor: 'transparent',
          cursor: 'not-allowed',
        },
      '@media print': {
        '.MuiDataGrid-toolbarWrapper, .MuiDataGrid-footerContainer': {
          display: 'none !important',
        },
        '.MuiDataGrid-root': {
          height: 'auto !important',
          overflow: 'visible !important',
          border: 'none !important',
        },
        '.datagrid-scroller': {
          overflow: 'visible !important',
        },
        '.MuiDataGrid-printSheet': {
          border: 'none !important',
          padding: '0 !important',
        },
      },
    }}
  />
);
