import { alpha, type Theme } from '@mui/material/styles';
import type { NavMenuTheme } from './types';

export interface NavMenuPalette {
  bg: string;
  subMenuBg: string;
  popupBg: string;
  borderColor: string;
  dividerColor: string;
  text: string;
  textMuted: string;
  textHover: string;
  itemHoverBg: string;
  itemSelectedBg: string;
  itemSelectedText: string;
  ancestorSelectedText: string;
  activeIndicator: string;
  dangerText: string;
  dangerHoverBg: string;
  dangerSelectedBg: string;
  disabledText: string;
  groupTitleText: string;
  popupShadow: string;
}

export const NAV_MENU_PALETTES: Record<NavMenuTheme, NavMenuPalette> = {
  light: {
    bg: '#FFFFFF',
    subMenuBg: '#FAFAFA',
    popupBg: '#FFFFFF',
    borderColor: '#E5E7EB',
    dividerColor: 'rgba(15, 23, 42, 0.08)',
    text: '#1E293B',
    textMuted: '#64748B',
    textHover: '#0F172A',
    itemHoverBg: 'rgba(15, 23, 42, 0.045)',
    itemSelectedBg: '#EBF4FF',
    itemSelectedText: '#1976D2',
    ancestorSelectedText: '#1976D2',
    activeIndicator: '#1976D2',
    dangerText: '#DC2626',
    dangerHoverBg: 'rgba(220, 38, 38, 0.08)',
    dangerSelectedBg: '#DC2626',
    disabledText: 'rgba(15, 23, 42, 0.3)',
    groupTitleText: '#64748B',
    popupShadow:
      '0 6px 16px 0 rgba(15, 23, 42, 0.08), 0 3px 6px -4px rgba(15, 23, 42, 0.12), 0 9px 28px 8px rgba(15, 23, 42, 0.05)',
  },
  dark: {
    bg: '#001529',
    subMenuBg: '#000C17',
    popupBg: '#001529',
    borderColor: 'rgba(255, 255, 255, 0.08)',
    dividerColor: 'rgba(255, 255, 255, 0.1)',
    text: 'rgba(255, 255, 255, 0.72)',
    textMuted: 'rgba(255, 255, 255, 0.48)',
    textHover: '#FFFFFF',
    itemHoverBg: 'rgba(255, 255, 255, 0.08)',
    itemSelectedBg: '#1976D2',
    itemSelectedText: '#FFFFFF',
    ancestorSelectedText: '#FFFFFF',
    activeIndicator: '#38BDF8',
    dangerText: '#F87171',
    dangerHoverBg: 'rgba(248, 113, 113, 0.16)',
    dangerSelectedBg: '#DC2626',
    disabledText: 'rgba(255, 255, 255, 0.28)',
    groupTitleText: 'rgba(255, 255, 255, 0.45)',
    popupShadow:
      '0 10px 28px rgba(0, 0, 0, 0.42), 0 4px 12px rgba(0, 0, 0, 0.32)',
  },
};

const navMenuPaletteCache = new WeakMap<
  Theme,
  Partial<Record<NavMenuTheme, NavMenuPalette>>
>();

function safeAlpha(color: string, opacity: number, fallback: string): string {
  try {
    return alpha(color, opacity);
  } catch {
    return fallback;
  }
}

/**
 * Derives a MUI-theme-synchronized `NavMenuPalette` in O(1) (cached per Theme).
 * - When `menuTheme === 'light'`: syncs primary/error accents and (when host is light)
 *   surface/border/text tokens directly with `muiTheme.palette`.
 * - When `menuTheme === 'dark'`: syncs primary/error accents with `muiTheme.palette`;
 *   uses host dark surface when `muiTheme.palette.mode === 'dark'`, or preserves the
 *   classic deep-navy `#001529` sidebar surface when embedded in a light host shell.
 */
export function resolveNavMenuPalette(
  muiTheme: Theme,
  menuTheme: NavMenuTheme,
): NavMenuPalette {
  let perTheme = navMenuPaletteCache.get(muiTheme);
  if (perTheme?.[menuTheme]) {
    return perTheme[menuTheme]!;
  }

  const hostIsDark = muiTheme.palette.mode === 'dark';
  const primary = muiTheme.palette.primary.main;
  const primaryLight = muiTheme.palette.primary.light;
  const primaryContrast = muiTheme.palette.primary.contrastText || '#FFFFFF';
  const errorMain = muiTheme.palette.error.main;
  const errorLight = muiTheme.palette.error.light;

  let resolved: NavMenuPalette;

  if (menuTheme === 'dark') {
    const base = NAV_MENU_PALETTES.dark;
    resolved = {
      ...base,
      bg: hostIsDark ? muiTheme.palette.background.paper : base.bg,
      subMenuBg: hostIsDark ? muiTheme.palette.background.default : base.subMenuBg,
      popupBg: hostIsDark ? muiTheme.palette.background.paper : base.popupBg,
      borderColor: hostIsDark ? muiTheme.palette.divider : base.borderColor,
      dividerColor: hostIsDark ? muiTheme.palette.divider : base.dividerColor,
      text: hostIsDark ? muiTheme.palette.text.secondary : base.text,
      textHover: hostIsDark ? muiTheme.palette.text.primary : base.textHover,
      disabledText: hostIsDark ? muiTheme.palette.text.disabled : base.disabledText,
      itemHoverBg: hostIsDark ? muiTheme.palette.action.hover : base.itemHoverBg,
      itemSelectedBg: primary,
      itemSelectedText: primaryContrast,
      ancestorSelectedText: hostIsDark ? muiTheme.palette.text.primary : '#FFFFFF',
      activeIndicator: primaryLight || primary,
      dangerText: errorLight || base.dangerText,
      dangerHoverBg: safeAlpha(errorMain, 0.16, base.dangerHoverBg),
      dangerSelectedBg: errorMain,
    };
  } else {
    const base = NAV_MENU_PALETTES.light;
    resolved = {
      ...base,
      bg: hostIsDark ? base.bg : muiTheme.palette.background.paper,
      subMenuBg: hostIsDark ? base.subMenuBg : muiTheme.palette.background.default,
      popupBg: hostIsDark ? base.popupBg : muiTheme.palette.background.paper,
      borderColor: hostIsDark ? base.borderColor : muiTheme.palette.divider,
      dividerColor: hostIsDark ? base.dividerColor : muiTheme.palette.divider,
      text: hostIsDark ? base.text : muiTheme.palette.text.primary,
      textMuted: hostIsDark ? base.textMuted : muiTheme.palette.text.secondary,
      textHover: hostIsDark ? base.textHover : muiTheme.palette.text.primary,
      disabledText: hostIsDark ? base.disabledText : muiTheme.palette.text.disabled,
      groupTitleText: hostIsDark ? base.groupTitleText : muiTheme.palette.text.secondary,
      itemHoverBg: hostIsDark ? base.itemHoverBg : muiTheme.palette.action.hover,
      itemSelectedBg: safeAlpha(primary, 0.1, base.itemSelectedBg),
      itemSelectedText: primary,
      ancestorSelectedText: primary,
      activeIndicator: primary,
      dangerText: errorMain,
      dangerHoverBg: safeAlpha(errorMain, 0.08, base.dangerHoverBg),
      dangerSelectedBg: errorMain,
    };
  }

  if (!perTheme) {
    perTheme = {};
    navMenuPaletteCache.set(muiTheme, perTheme);
  }
  perTheme[menuTheme] = resolved;
  return resolved;
}
