import type { CSSObject } from '@mui/material/styles';

/**
 * Scoped utility styles for aligned monospace tabular numerals inside
 * DatePicker, RangePicker, CalendarPanel, and their Popper surfaces.
 * Keeps styles scoped to component containers with zero global CSS leakage.
 */
export const DATE_PICKER_TABULAR_SX: CSSObject = {
  '& .tabular-nums': {
    fontVariantNumeric: 'tabular-nums',
  },
  '& .font-mono-tabular': {
    fontFamily:
      "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
    fontVariantNumeric: 'tabular-nums',
  },
};
