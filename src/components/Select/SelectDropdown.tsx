import React, { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import ClickAwayListener from '@mui/material/ClickAwayListener';
import Grow from '@mui/material/Grow';
import Paper from '@mui/material/Paper';
import Popper from '@mui/material/Popper';
import Typography from '@mui/material/Typography';
import { alpha, useTheme } from '@mui/material/styles';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined';
import {
  computeVirtualRange,
  isOptionDisabledByMaxCount,
  mapSelectPlacement,
} from './core/selectCore';
import type {
  SelectFlattenOption,
  SelectPlacement,
  SelectRawValue,
} from './types';

const VIRTUAL_THRESHOLD = 48;

const POPPER_MODIFIERS = [
  { name: 'offset', options: { offset: [0, 4] } },
  {
    name: 'preventOverflow',
    options: { padding: 8, boundary: 'viewport' },
  },
];

export interface SelectDropdownHandle {
  scrollToRow: (rowIndex: number) => void;
  scrollToOptionIndex: (optionIndex: number) => void;
}

export interface SelectDropdownProps {
  open: boolean;
  anchorEl: HTMLDivElement | null;
  anchorRef: React.RefObject<HTMLDivElement | null>;
  popupPaperRef: React.RefObject<HTMLDivElement | null>;
  listboxId: string;
  placement: SelectPlacement;
  popupMatchSelectWidth: boolean | number;
  popupClassName?: string;
  flattened: readonly SelectFlattenOption[];
  selectedValueSet: ReadonlySet<SelectRawValue>;
  isMultiple: boolean;
  maxCount?: number;
  activeRowIndex: number;
  listHeight: number;
  listItemHeight: number;
  virtual: boolean;
  loading: boolean;
  notFoundContent?: React.ReactNode;
  menuItemSelectedIcon?: React.ReactNode;
  optionRender?: (
    option: SelectFlattenOption,
    info: { index: number },
  ) => React.ReactNode;
  popupRender?: (menu: React.ReactNode) => React.ReactNode;
  onSelectRow: (row: SelectFlattenOption) => void;
  onActiveRowChange: (rowIndex: number) => void;
  onClose: () => void;
  onPopupScroll?: (event: React.UIEvent<HTMLDivElement>) => void;
}

export const SelectDropdown = React.forwardRef<
  SelectDropdownHandle,
  SelectDropdownProps
>(function SelectDropdown(props, ref) {
  const {
    open,
    anchorEl,
    anchorRef,
    popupPaperRef,
    listboxId,
    placement,
    popupMatchSelectWidth,
    popupClassName,
    flattened,
    selectedValueSet,
    isMultiple,
    maxCount,
    activeRowIndex,
    listHeight,
    listItemHeight,
    virtual,
    loading,
    notFoundContent,
    menuItemSelectedIcon,
    optionRender,
    popupRender,
    onSelectRow,
    onActiveRowChange,
    onClose,
    onPopupScroll,
  } = props;

  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const listRef = useRef<HTMLDivElement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [triggerWidth, setTriggerWidth] = useState<number>(0);

  const useVirtual = virtual && flattened.length >= VIRTUAL_THRESHOLD;
  const popperPlacement = mapSelectPlacement(placement);
  const transformOrigin = placement.startsWith('top')
    ? placement.endsWith('Right')
      ? 'bottom right'
      : 'bottom left'
    : placement.endsWith('Right')
      ? 'top right'
      : 'top left';

  // Keep popup width synchronized with the trigger element while open
  useEffect(() => {
    if (!open || !anchorEl) return;
    const syncWidth = () => {
      const rect = anchorEl.getBoundingClientRect();
      setTriggerWidth(Math.round(rect.width));
    };
    syncWidth();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(syncWidth);
    observer.observe(anchorEl);
    return () => observer.disconnect();
  }, [open, anchorEl]);

  // Reset scroll offset when closed or filtered list shrinks drastically
  useEffect(() => {
    if (!open) {
      setScrollTop(0);
      return;
    }
    if (listRef.current) {
      const maxScroll = Math.max(0, flattened.length * listItemHeight - listHeight);
      if (listRef.current.scrollTop > maxScroll) {
        listRef.current.scrollTop = 0;
        setScrollTop(0);
      }
    }
  }, [open, flattened.length, listHeight, listItemHeight]);

  const scrollToRow = (rowIndex: number) => {
    const container = listRef.current;
    if (!container || rowIndex < 0 || rowIndex >= flattened.length) return;
    const itemTop = rowIndex * listItemHeight;
    const itemBottom = itemTop + listItemHeight;
    const viewTop = container.scrollTop;
    const viewBottom = viewTop + container.clientHeight;

    if (itemTop < viewTop) {
      container.scrollTop = itemTop;
      setScrollTop(itemTop);
    } else if (itemBottom > viewBottom) {
      const nextTop = Math.max(0, itemBottom - container.clientHeight);
      container.scrollTop = nextTop;
      setScrollTop(nextTop);
    }
  };

  useImperativeHandle(
    ref,
    () => ({
      scrollToRow,
      scrollToOptionIndex: (optionIndex: number) => {
        const rowIdx = flattened.findIndex(
          (row) => row.type === 'option' && row.optionIndex === optionIndex,
        );
        if (rowIdx >= 0) {
          scrollToRow(rowIdx);
        }
      },
    }),
    [flattened, listItemHeight],
  );

  // Auto-scroll active keyboard option into viewport
  useEffect(() => {
    if (!open || activeRowIndex < 0) return;
    if (useVirtual) {
      scrollToRow(activeRowIndex);
      return;
    }
    const container = listRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(
      `[data-row-index="${activeRowIndex}"]`,
    );
    if (target) {
      const top = target.offsetTop;
      const bottom = top + target.offsetHeight;
      if (top < container.scrollTop) {
        container.scrollTop = top;
      } else if (bottom > container.scrollTop + container.clientHeight) {
        container.scrollTop = Math.max(0, bottom - container.clientHeight);
      }
    }
  }, [open, activeRowIndex, useVirtual]);

  const virtualRange = useMemo(() => {
    if (!useVirtual) return null;
    return computeVirtualRange({
      totalCount: flattened.length,
      itemHeight: listItemHeight,
      viewportHeight: listHeight,
      scrollTop,
      overscan: 5,
    });
  }, [useVirtual, flattened.length, listItemHeight, listHeight, scrollTop]);

  const visibleSlice = useMemo(() => {
    if (!useVirtual || !virtualRange) {
      return flattened.map((row, rowIndex) => ({ row, rowIndex }));
    }
    const slice: Array<{ row: SelectFlattenOption; rowIndex: number }> = [];
    for (let i = virtualRange.startIndex; i <= virtualRange.endIndex; i += 1) {
      const row = flattened[i];
      if (row) {
        slice.push({ row, rowIndex: i });
      }
    }
    return slice;
  }, [useVirtual, virtualRange, flattened]);

  const popupWidthSx = useMemo(() => {
    if (typeof popupMatchSelectWidth === 'number') {
      return { width: `${popupMatchSelectWidth}px` };
    }
    if (popupMatchSelectWidth === false) {
      return {
        minWidth: triggerWidth > 0 ? `${triggerWidth}px` : '160px',
        maxWidth: 'min(480px, calc(100vw - 24px))',
      };
    }
    return {
      width: triggerWidth > 0 ? `${triggerWidth}px` : undefined,
      minWidth: '120px',
    };
  }, [popupMatchSelectWidth, triggerWidth]);

  const handleScroll = (event: React.UIEvent<HTMLDivElement>) => {
    if (useVirtual) {
      setScrollTop(event.currentTarget.scrollTop);
    }
    onPopupScroll?.(event);
  };

  const renderMenuBody = () => {
    if (loading && flattened.length === 0) {
      return (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 1,
            py: 3,
            px: 2,
            color: theme.palette.text.secondary,
          }}
        >
          <CircularProgress size={16} thickness={4.5} />
          <Typography variant="body2" sx={{ fontSize: 13 }}>
            加载中...
          </Typography>
        </Box>
      );
    }

    if (flattened.length === 0) {
      return (
        <Box
          data-select-empty="true"
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 0.75,
            py: 3,
            px: 2,
            color: theme.palette.text.secondary,
          }}
        >
          {notFoundContent !== undefined ? (
            notFoundContent
          ) : (
            <>
              <InboxOutlinedIcon
                sx={{ fontSize: 22, opacity: 0.45 }}
              />
              <Typography variant="body2" sx={{ fontSize: 12.5 }}>
                暂无匹配选项
              </Typography>
            </>
          )}
        </Box>
      );
    }

    return (
      <Box
        ref={listRef}
        id={listboxId}
        role="listbox"
        aria-multiselectable={isMultiple || undefined}
        onScroll={handleScroll}
        sx={{
          maxHeight: `${listHeight}px`,
          overflowY: 'auto',
          overflowX: 'hidden',
          py: 0.5,
          px: 0.5,
          overscrollBehavior: 'contain',
        }}
      >
        {useVirtual && virtualRange && virtualRange.topPadding > 0 ? (
          <Box sx={{ height: `${virtualRange.topPadding}px`, flexShrink: 0 }} />
        ) : null}

        {visibleSlice.map(({ row, rowIndex }) => {
          if (row.type === 'group') {
            return (
              <Box
                key={row.key}
                role="presentation"
                data-select-group="true"
                sx={{
                  px: 1.25,
                  height: useVirtual ? `${listItemHeight}px` : undefined,
                  py: useVirtual ? 0 : 0.6,
                  display: 'flex',
                  alignItems: 'center',
                  fontSize: 11.5,
                  fontWeight: 600,
                  letterSpacing: '0.02em',
                  color: theme.palette.text.secondary,
                  userSelect: 'none',
                }}
              >
                {row.label}
              </Box>
            );
          }

          const isSelected =
            row.value !== undefined && selectedValueSet.has(row.value);
          const lockedByMax =
            isMultiple &&
            isOptionDisabledByMaxCount(
              isSelected,
              selectedValueSet.size,
              maxCount,
            );
          const isDisabled = row.disabled || lockedByMax;
          const isActive = rowIndex === activeRowIndex && !isDisabled;

          const renderedContent = optionRender
            ? optionRender(row, { index: row.optionIndex })
            : row.label;

          return (
            <Box
              key={row.key}
              id={`${listboxId}-opt-${rowIndex}`}
              role="option"
              aria-selected={isSelected}
              aria-disabled={isDisabled || undefined}
              data-row-index={rowIndex}
              data-option-value={row.value !== undefined ? String(row.value) : ''}
              data-selected={isSelected ? 'true' : 'false'}
              data-active={isActive ? 'true' : 'false'}
              title={row.title}
              className={row.data.className}
              style={row.data.style}
              onMouseDown={(event) => {
                // Keep focus on trigger/search input when clicking an option
                event.preventDefault();
              }}
              onMouseEnter={() => {
                if (!isDisabled) {
                  onActiveRowChange(rowIndex);
                }
              }}
              onClick={() => {
                if (!isDisabled) {
                  onSelectRow(row);
                }
              }}
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1,
                minHeight: `${listItemHeight}px`,
                height: useVirtual ? `${listItemHeight}px` : undefined,
                px: 1.25,
                py: useVirtual ? 0 : 0.65,
                pl: row.groupLabel !== undefined ? 2 : 1.25,
                borderRadius: `${Math.max(4, Number(theme.shape.borderRadius) - 2)}px`,
                fontSize: 13.5,
                lineHeight: 1.45,
                cursor: isDisabled ? 'not-allowed' : 'pointer',
                userSelect: 'none',
                color: isDisabled
                  ? theme.palette.text.disabled
                  : isSelected
                    ? theme.palette.primary.main
                    : theme.palette.text.primary,
                fontWeight: isSelected ? 600 : 400,
                bgcolor: isSelected
                  ? alpha(theme.palette.primary.main, isDark ? 0.2 : 0.1)
                  : isActive
                    ? theme.palette.action.hover
                    : 'transparent',
                transition: theme.transitions.create('background-color', {
                  duration: 90,
                }),
                '&:hover': !isDisabled
                  ? {
                      bgcolor: isSelected
                        ? alpha(theme.palette.primary.main, isDark ? 0.26 : 0.14)
                        : theme.palette.action.hover,
                    }
                  : undefined,
              }}
            >
              <Box
                component="span"
                sx={{
                  flex: 1,
                  minWidth: 0,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {renderedContent}
              </Box>
              {isMultiple && isSelected ? (
                <Box
                  component="span"
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    flexShrink: 0,
                    color: theme.palette.primary.main,
                  }}
                >
                  {menuItemSelectedIcon !== undefined ? (
                    menuItemSelectedIcon
                  ) : (
                    <CheckRoundedIcon sx={{ fontSize: 16 }} />
                  )}
                </Box>
              ) : null}
            </Box>
          );
        })}

        {useVirtual && virtualRange && virtualRange.bottomPadding > 0 ? (
          <Box sx={{ height: `${virtualRange.bottomPadding}px`, flexShrink: 0 }} />
        ) : null}
      </Box>
    );
  };

  const menuElement = renderMenuBody();
  const finalContent = popupRender ? popupRender(menuElement) : menuElement;

  const popupRadius =
    typeof theme.shape.borderRadius === 'number'
      ? `${Math.max(6, theme.shape.borderRadius + 2)}px`
      : theme.shape.borderRadius;

  return (
    <Popper
      open={open && Boolean(anchorEl)}
      anchorEl={anchorEl}
      placement={popperPlacement}
      transition
      modifiers={POPPER_MODIFIERS}
      sx={{ zIndex: theme.zIndex.modal + 60 }}
    >
      {({ TransitionProps }) => (
        <Grow
          {...TransitionProps}
          timeout={{ enter: 150, exit: 100 }}
          style={{ transformOrigin }}
        >
          <div>
            <ClickAwayListener
              onClickAway={(event) => {
                if (
                  anchorRef.current &&
                  event.target instanceof Node &&
                  anchorRef.current.contains(event.target)
                ) {
                  return;
                }
                onClose();
              }}
            >
              <Paper
                ref={popupPaperRef}
                elevation={0}
                className={popupClassName}
                data-select-popup="true"
                sx={{
                  ...popupWidthSx,
                  bgcolor: theme.palette.background.paper,
                  color: theme.palette.text.primary,
                  border: `1px solid ${theme.palette.divider}`,
                  borderRadius: popupRadius,
                  boxShadow: theme.shadows[8],
                  overflow: 'hidden',
                }}
              >
                {finalContent}
              </Paper>
            </ClickAwayListener>
          </div>
        </Grow>
      )}
    </Popper>
  );
});

SelectDropdown.displayName = 'SelectDropdown';
