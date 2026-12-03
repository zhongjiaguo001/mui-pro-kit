import type React from 'react';
import type { SxProps, Theme } from '@mui/material/styles';

export type SplitterLayout = 'horizontal' | 'vertical';

export type SplitterSizeValue = number | string;

export type SplitterShowCollapsibleIcon = boolean | 'auto';

export interface SplitterCollapsibleConfig {
  /** Allow collapsing this panel toward the start direction (left in LTR / top in vertical). */
  start?: boolean;
  /** Allow collapsing this panel toward the end direction (right in LTR / bottom in vertical). */
  end?: boolean;
  /** Controls visibility of collapse trigger icons on adjacent split bars. Defaults to `'auto'` (show on hover/focus or while collapsed). */
  showCollapsibleIcon?: SplitterShowCollapsibleIcon;
}

export type SplitterCollapsible = boolean | SplitterCollapsibleConfig;

export interface SplitterNormalizedCollapsible {
  start: boolean;
  end: boolean;
  showCollapsibleIcon: SplitterShowCollapsibleIcon;
}

export interface SplitterCollapsibleIcon {
  /** Custom icon for start-direction collapse/expand trigger. */
  start?: React.ReactNode;
  /** Custom icon for end-direction collapse/expand trigger. */
  end?: React.ReactNode;
}

export interface SplitterSemanticClassNames {
  root?: string;
  panel?: string;
  dragger?: string;
  draggerIcon?: string;
  collapseButton?: string;
}

export interface SplitterSemanticStyles {
  root?: React.CSSProperties;
  panel?: React.CSSProperties;
  dragger?: React.CSSProperties;
  draggerIcon?: React.CSSProperties;
  collapseButton?: React.CSSProperties;
}

export interface SplitterPanelProps {
  /** Initial panel size in px (number / `'200px'`) or percentage (`'30%'`). */
  defaultSize?: SplitterSizeValue;
  /** Controlled panel size in px or percentage. */
  size?: SplitterSizeValue;
  /** Minimum allowed panel size in px or percentage. */
  min?: SplitterSizeValue;
  /** Maximum allowed panel size in px or percentage. */
  max?: SplitterSizeValue;
  /** Whether adjacent split bars can resize this panel. Defaults to `true`. */
  resizable?: boolean;
  /** Enable quick collapse buttons on adjacent split bars. Defaults to `false`. */
  collapsible?: SplitterCollapsible;
  /** Panel contents. */
  children?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  sx?: SxProps<Theme>;
  'data-testid'?: string;
}

export interface SplitterProps {
  /** Split axis direction. Defaults to `'horizontal'`. */
  layout?: SplitterLayout;
  /** Alias for `layout` (matches Ant Design v6 API). Takes precedence if provided alongside `layout`. */
  orientation?: SplitterLayout;
  /** Delay updating panel sizes until dragging ends, showing a preview ghost bar while dragging. Defaults to `false`. */
  lazy?: boolean;
  /** Custom icon inside the split bar drag handle. */
  draggerIcon?: React.ReactNode;
  /** Custom icons for start/end quick-collapse buttons. */
  collapsibleIcon?: SplitterCollapsibleIcon;
  /** Fired when pointer or keyboard resize begins, passing current panel pixel sizes. */
  onResizeStart?: (sizes: number[]) => void;
  /** Fired continuously during resize (or on release in `lazy` mode), passing updated panel pixel sizes. */
  onResize?: (sizes: number[]) => void;
  /** Fired when resize finishes, passing final panel pixel sizes. */
  onResizeEnd?: (sizes: number[]) => void;
  /** Fired when a panel is collapsed or expanded via collapse triggers or keyboard. */
  onCollapse?: (collapsed: boolean[], sizes: number[]) => void;
  /** Semantic slot class names. */
  classNames?: SplitterSemanticClassNames;
  /** Semantic slot inline styles. */
  styles?: SplitterSemanticStyles;
  /** Explicit text direction override (`'ltr' | 'rtl'`). Defaults to MUI theme direction. */
  dir?: 'ltr' | 'rtl';
  /** Accessible label for the splitter container. */
  ariaLabel?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  children?: React.ReactNode;
  id?: string;
  className?: string;
  style?: React.CSSProperties;
  sx?: SxProps<Theme>;
  'data-testid'?: string;
}

export interface NormalizedPanelMeta {
  key: string;
  defaultSize?: SplitterSizeValue;
  size?: SplitterSizeValue;
  min?: SplitterSizeValue;
  max?: SplitterSizeValue;
  resizable: boolean;
  collapsible: SplitterNormalizedCollapsible;
}

export type SplitBarActionType = 'collapse' | 'expand' | null;

export interface SplitBarCapabilities {
  /** Whether the split bar can be dragged to resize its adjacent panels. */
  resizable: boolean;
  /** Action performed when clicking the start-direction button (← in LTR / ↑ in vertical). */
  startAction: SplitBarActionType;
  /** Target panel index affected by the start-direction button. */
  startTargetIndex: number | null;
  /** Action performed when clicking the end-direction button (→ in LTR / ↓ in vertical). */
  endAction: SplitBarActionType;
  /** Target panel index affected by the end-direction button. */
  endTargetIndex: number | null;
  /** Visibility mode for start collapse icon. */
  startIconMode: SplitterShowCollapsibleIcon;
  /** Visibility mode for end collapse icon. */
  endIconMode: SplitterShowCollapsibleIcon;
}
