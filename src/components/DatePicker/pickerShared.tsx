import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import Box from '@mui/material/Box';
import ClickAwayListener from '@mui/material/ClickAwayListener';
import Grow from '@mui/material/Grow';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Popper from '@mui/material/Popper';
import { alpha, useTheme, type Theme } from '@mui/material/styles';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import CancelIcon from '@mui/icons-material/Cancel';
import { msUntilNextMidnight, startOfDay, toDateKey } from './core/dateCore';
import { DATE_PICKER_TABULAR_SX } from './tabularStyles';
import type { PickerSize, PickerStatus, PickerVariant } from './types';

const CANCEL_ICON_NODE = <CancelIcon sx={{ fontSize: 15 }} />;
const CALENDAR_ICON_NODE = <CalendarTodayOutlinedIcon sx={{ fontSize: 15 }} />;

export function formatBorderRadiusOffset(
  baseRadius: number | string,
  delta: number,
  min = 4,
): string {
  return typeof baseRadius === 'number'
    ? `${Math.max(min, baseRadius + delta)}px`
    : baseRadius;
}

// Shared singleton store keeping `today` live across midnight with a single timer + visibility wakeup
let currentTodaySnapshot: Date = startOfDay(new Date());
let currentTodayKey: string = toDateKey(currentTodaySnapshot);
let midnightTimerId: ReturnType<typeof setTimeout> | null = null;
const todayListeners = new Set<() => void>();

function syncTodaySnapshot(): boolean {
  const now = new Date();
  const nextKey = toDateKey(now);
  if (nextKey === currentTodayKey) {
    return false;
  }
  currentTodayKey = nextKey;
  currentTodaySnapshot = startOfDay(now);
  todayListeners.forEach((listener) => listener());
  return true;
}

function scheduleNextMidnightTick(): void {
  if (midnightTimerId !== null) {
    clearTimeout(midnightTimerId);
    midnightTimerId = null;
  }
  if (todayListeners.size === 0 || typeof window === 'undefined') {
    return;
  }
  const delay = msUntilNextMidnight(new Date()) + 50;
  midnightTimerId = setTimeout(() => {
    midnightTimerId = null;
    syncTodaySnapshot();
    scheduleNextMidnightTick();
  }, delay);
}

function handleTodayVisibilityChange(): void {
  if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
    syncTodaySnapshot();
    scheduleNextMidnightTick();
  }
}

function subscribeToday(listener: () => void): () => void {
  const wasEmpty = todayListeners.size === 0;
  todayListeners.add(listener);
  if (wasEmpty && typeof window !== 'undefined') {
    syncTodaySnapshot();
    scheduleNextMidnightTick();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleTodayVisibilityChange);
    }
  }
  return () => {
    todayListeners.delete(listener);
    if (todayListeners.size === 0) {
      if (midnightTimerId !== null) {
        clearTimeout(midnightTimerId);
        midnightTimerId = null;
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener(
          'visibilitychange',
          handleTodayVisibilityChange,
        );
      }
    }
  };
}

function getTodaySnapshot(): Date {
  return currentTodaySnapshot;
}

/**
 * Forces a lightweight day-boundary check (e.g., when opening a picker popup).
 */
export function refreshTodayIfNeeded(): void {
  if (syncTodaySnapshot()) {
    scheduleNextMidnightTick();
  }
}

/**
 * Returns a referentially stable local-midnight `Date` for today that
 * automatically updates across midnight and tab sleep/resume without
 * spawning per-component timers.
 */
export function useToday(): Date {
  return useSyncExternalStore(
    subscribeToday,
    getTodaySnapshot,
    getTodaySnapshot,
  );
}

export const PICKER_POPPER_MODIFIERS = [
  { name: 'offset', options: { offset: [0, 6] } },
  {
    name: 'preventOverflow',
    options: { padding: 8, boundary: 'viewport' },
  },
];

export const EMPTY_DATE_ARRAY: Date[] = [];

export const DEFAULT_ALLOW_EMPTY: [boolean, boolean] = [false, false];

export function resolvePickerHeight(size: PickerSize): number {
  if (size === 'small') return 30;
  if (size === 'large') return 42;
  return 36;
}

export function resolvePickerBorderColors(
  theme: Theme,
  status: PickerStatus,
  isOpen: boolean,
  disabled: boolean,
): { base: string; hover: string; ring: string } {
  const ring =
    status === 'error'
      ? theme.palette.error.main
      : status === 'warning'
        ? theme.palette.warning.main
        : theme.palette.primary.main;

  if (disabled) {
    return {
      base: theme.palette.divider,
      hover: theme.palette.divider,
      ring,
    };
  }
  if (status === 'error') {
    return {
      base: theme.palette.error.main,
      hover: theme.palette.error.main,
      ring,
    };
  }
  if (status === 'warning') {
    return {
      base: theme.palette.warning.main,
      hover: theme.palette.warning.main,
      ring,
    };
  }
  if (isOpen) {
    return {
      base: theme.palette.primary.main,
      hover: theme.palette.primary.main,
      ring,
    };
  }
  return {
    base: alpha(theme.palette.text.primary, 0.23),
    hover: alpha(theme.palette.text.primary, 0.56),
    ring,
  };
}

export function buildPickerTriggerSx(params: {
  theme: Theme;
  variant: PickerVariant;
  status: PickerStatus;
  isOpen: boolean;
  disabled: boolean;
  canClear: boolean;
}) {
  const { theme, variant, status, isOpen, disabled, canClear } = params;
  const isDark = theme.palette.mode === 'dark';
  const radiusPx = `${theme.shape.borderRadius}px`;
  const { base: borderColor, hover: hoverBorderColor, ring: ringColor } =
    resolvePickerBorderColors(theme, status, isOpen, disabled);

  const filledBg = isDark
    ? alpha(theme.palette.common.white, 0.08)
    : alpha(theme.palette.common.black, 0.05);

  const variantSx =
    variant === 'filled'
      ? {
          bgcolor: disabled
            ? theme.palette.action.disabledBackground
            : isOpen
              ? theme.palette.background.paper
              : filledBg,
          border: `1px solid ${isOpen || status ? borderColor : 'transparent'}`,
          borderRadius: radiusPx,
          ...(!disabled && !isOpen && !status
            ? {
                '&:hover': {
                  bgcolor: isDark
                    ? alpha(theme.palette.common.white, 0.12)
                    : alpha(theme.palette.common.black, 0.08),
                },
              }
            : {}),
        }
      : variant === 'borderless'
        ? {
            bgcolor: 'transparent',
            border: '1px solid transparent',
            borderRadius: radiusPx,
          }
        : variant === 'underlined'
          ? {
              bgcolor: 'transparent',
              border: 'none',
              borderBottom: `1px solid ${borderColor}`,
              borderRadius: 0,
              ...(!disabled
                ? { '&:hover': { borderBottomColor: hoverBorderColor } }
                : {}),
            }
          : {
              bgcolor: disabled
                ? theme.palette.action.disabledBackground
                : theme.palette.background.paper,
              border: `1px solid ${borderColor}`,
              borderRadius: radiusPx,
              ...(!disabled
                ? { '&:hover': { borderColor: hoverBorderColor } }
                : {}),
            };

  const clearHoverSx = canClear
    ? {
        '& .dp-suffix-clear': { display: 'none' },
        '& .dp-suffix-icon': { display: 'inline-flex' },
        '&:hover .dp-suffix-clear, &:focus-within .dp-suffix-clear': {
          display: 'inline-flex',
        },
        '&:hover .dp-suffix-icon, &:focus-within .dp-suffix-icon': {
          display: 'none',
        },
      }
    : undefined;

  return {
    transition: theme.transitions.create(
      ['border-color', 'box-shadow', 'background-color'],
      { duration: 150 },
    ),
    boxShadow:
      isOpen && variant !== 'borderless' && variant !== 'underlined'
        ? `0 0 0 2px ${alpha(ringColor, isDark ? 0.28 : 0.16)}`
        : 'none',
    ...variantSx,
    ...clearHoverSx,
  };
}

/**
 * Stable Escape-key dismissal listener that never re-binds `document`
 * listeners when unrelated picker state changes.
 */
export function useEscapeToClose(isOpen: boolean, onClose: () => void): void {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () =>
      window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, [isOpen]);
}

export interface PickerSuffixIconProps {
  canClear: boolean;
  clearAriaLabel: string;
  onClear: (e: React.MouseEvent) => void;
  status: PickerStatus;
}

export const PickerSuffixIcon: React.FC<PickerSuffixIconProps> = React.memo(
  ({ canClear, clearAriaLabel, onClear, status }) => {
    const theme = useTheme();
    const iconColor =
      status === 'error'
        ? theme.palette.error.main
        : status === 'warning'
          ? theme.palette.warning.main
          : theme.palette.text.secondary;

    return (
      <>
        {canClear ? (
          <IconButton
            size="small"
            className="dp-suffix-clear"
            aria-label={clearAriaLabel}
            onClick={onClear}
            sx={{
              p: 0.15,
              color: theme.palette.text.secondary,
              '&:hover': { color: theme.palette.text.primary },
            }}
          >
            {CANCEL_ICON_NODE}
          </IconButton>
        ) : null}
        <Box
          component="span"
          className="dp-suffix-icon"
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            flexShrink: 0,
            color: iconColor,
          }}
        >
          {CALENDAR_ICON_NODE}
        </Box>
      </>
    );
  },
);
PickerSuffixIcon.displayName = 'PickerSuffixIcon';

export interface PickerPopperShellProps {
  open: boolean;
  anchorEl: HTMLDivElement | null;
  anchorRef: React.RefObject<HTMLDivElement | null>;
  popupKind: 'single' | 'range';
  onClose: () => void;
  children: React.ReactNode;
}

export const PickerPopperShell: React.FC<PickerPopperShellProps> = ({
  open,
  anchorEl,
  anchorRef,
  popupKind,
  onClose,
  children,
}) => {
  const theme = useTheme();
  const popupRadiusPx = formatBorderRadiusOffset(theme.shape.borderRadius, 2);

  return (
    <Popper
      open={open && Boolean(anchorEl)}
      anchorEl={anchorEl}
      placement="bottom-start"
      transition
      modifiers={PICKER_POPPER_MODIFIERS}
      sx={{ zIndex: theme.zIndex.modal + 60 }}
    >
      {({ TransitionProps }) => (
        <Grow
          {...TransitionProps}
          timeout={{ enter: 160, exit: 110 }}
          style={{ transformOrigin: 'top left' }}
        >
          <div>
            <ClickAwayListener
              onClickAway={(ev) => {
                if (
                  anchorRef.current &&
                  ev.target instanceof Node &&
                  anchorRef.current.contains(ev.target)
                ) {
                  return;
                }
                onClose();
              }}
            >
              <Paper
                elevation={0}
                data-date-popup={popupKind}
                sx={{
                  bgcolor: theme.palette.background.paper,
                  color: theme.palette.text.primary,
                  border: `1px solid ${theme.palette.divider}`,
                  borderRadius: popupRadiusPx,
                  boxShadow: theme.shadows[8],
                  overflow: 'hidden',
                  ...DATE_PICKER_TABULAR_SX,
                }}
              >
                {children}
              </Paper>
            </ClickAwayListener>
          </div>
        </Grow>
      )}
    </Popper>
  );
};
