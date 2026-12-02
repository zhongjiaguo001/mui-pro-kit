import React, {
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import CircularProgress from '@mui/material/CircularProgress';
import ClickAwayListener from '@mui/material/ClickAwayListener';
import Grow from '@mui/material/Grow';
import Paper from '@mui/material/Paper';
import Popper from '@mui/material/Popper';
import Typography from '@mui/material/Typography';
import { alpha, styled, type Theme } from '@mui/material/styles';
import CheckIcon from '@mui/icons-material/Check';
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

const POPPER_SX = (theme: Theme) => ({
  zIndex: theme.zIndex.modal + 60,
});

const preventMouseDownDefault = (event: React.MouseEvent) => {
  // Keep focus on trigger/search input when clicking an option
  event.preventDefault();
};

const CHECK_ICON_NODE = <CheckIcon sx={{ fontSize: 18 }} />;
const EMPTY_INBOX_ICON_NODE = (
  <InboxOutlinedIcon sx={{ fontSize: 24, opacity: 0.45 }} />
);
const LOADING_SPINNER_NODE = <CircularProgress size={18} thickness={4} />;

const DropdownPaper = styled(Paper)(({ theme }) => ({
  backgroundColor: theme.palette.background.paper,
  backgroundImage: 'none',
  color: theme.palette.text.primary,
  borderRadius: theme.shape.borderRadius,
  boxShadow: theme.shadows[8],
  border:
    theme.palette.mode === 'dark'
      ? `1px solid ${theme.palette.divider}`
      : 'none',
  overflow: 'hidden',
}));

const DropdownList = styled('div')(({ theme }) => ({
  overflowY: 'auto',
  overflowX: 'hidden',
  paddingTop: theme.spacing(1),
  paddingBottom: theme.spacing(1),
  overscrollBehavior: 'contain',
}));

const DropdownEmptyState = styled('div')(({ theme }) => ({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: theme.spacing(0.75),
  padding: theme.spacing(3, 2),
  color: theme.palette.text.secondary,
}));

const DropdownLoadingState = styled('div')(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: theme.spacing(1.25),
  padding: theme.spacing(3, 2),
  color: theme.palette.text.secondary,
}));

const DropdownGroupHeader = styled('div')(({ theme }) => ({
  paddingLeft: theme.spacing(2),
  paddingRight: theme.spacing(2),
  display: 'flex',
  alignItems: 'center',
  fontFamily: theme.typography.fontFamily,
  fontSize: '0.75rem',
  fontWeight: theme.typography.fontWeightMedium,
  lineHeight: '32px',
  color: theme.palette.text.secondary,
  userSelect: 'none',
  boxSizing: 'border-box',
}));

/**
 * Authentic Material UI MenuItem-styled option row.
 * Uses data attributes for active/selected/disabled/grouped states so scrolling
 * or keyboard navigation across 10,000 rows injects zero Emotion CSS rules.
 */
const DropdownOptionRow = styled('div')(({ theme }) => {
  const selectedBg = alpha(
    theme.palette.primary.main,
    theme.palette.action.selectedOpacity,
  );
  const selectedHoverBg = alpha(
    theme.palette.primary.main,
    theme.palette.action.selectedOpacity + theme.palette.action.hoverOpacity,
  );

  return {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(1.5),
    paddingLeft: theme.spacing(2),
    paddingRight: theme.spacing(2),
    fontFamily: theme.typography.fontFamily,
    fontSize: '0.875rem',
    lineHeight: 1.5,
    letterSpacing: '0.00938em',
    color: theme.palette.text.primary,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    userSelect: 'none',
    boxSizing: 'border-box',
    transition: theme.transitions.create('background-color', {
      duration: theme.transitions.duration.shortest,
    }),
    '&[data-grouped="true"]': {
      paddingLeft: theme.spacing(3),
    },
    '&[data-active="true"]': {
      backgroundColor: theme.palette.action.hover,
    },
    '&[data-selected="true"]': {
      backgroundColor: selectedBg,
      color: theme.palette.primary.main,
      fontWeight: theme.typography.fontWeightMedium,
    },
    '&[data-selected="true"][data-active="true"]': {
      backgroundColor: selectedHoverBg,
    },
    '&:hover:not([aria-disabled="true"])': {
      backgroundColor: theme.palette.action.hover,
    },
    '&[data-selected="true"]:hover:not([aria-disabled="true"])': {
      backgroundColor: selectedHoverBg,
    },
    '&[aria-disabled="true"]': {
      color: theme.palette.text.disabled,
      cursor: 'default',
      opacity: theme.palette.action.disabledOpacity,
    },
  };
});

const DropdownOptionLabel = styled('span')({
  flex: 1,
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

const DropdownCheckSlot = styled('span')(({ theme }) => ({
  display: 'inline-flex',
  alignItems: 'center',
  flexShrink: 0,
  color: theme.palette.primary.main,
}));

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
  onPopupBlurCapture?: (event: React.FocusEvent<HTMLDivElement>) => void;
  onPopupScroll?: (event: React.UIEvent<HTMLDivElement>) => void;
}

const SelectDropdownInner = React.forwardRef<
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
    onPopupBlurCapture,
    onPopupScroll,
  } = props;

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

  const scrollToRow = useCallback(
    (rowIndex: number) => {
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
    },
    [flattened.length, listItemHeight],
  );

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
    [flattened, scrollToRow],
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
  }, [open, activeRowIndex, useVirtual, scrollToRow]);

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

  const popupWidthStyle = useMemo<React.CSSProperties>(() => {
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

  const handleScroll = useCallback(
    (event: React.UIEvent<HTMLDivElement>) => {
      if (useVirtual) {
        setScrollTop(event.currentTarget.scrollTop);
      }
      onPopupScroll?.(event);
    },
    [onPopupScroll, useVirtual],
  );

  const handleClickAway = useCallback(
    (event: MouseEvent | TouchEvent) => {
      if (
        anchorRef.current &&
        event.target instanceof Node &&
        anchorRef.current.contains(event.target)
      ) {
        return;
      }
      onClose();
    },
    [anchorRef, onClose],
  );

  const renderMenuBody = () => {
    if (loading && flattened.length === 0) {
      return (
        <DropdownLoadingState>
          {LOADING_SPINNER_NODE}
          <Typography variant="body2">加载中...</Typography>
        </DropdownLoadingState>
      );
    }

    if (flattened.length === 0) {
      return (
        <DropdownEmptyState data-select-empty="true">
          {notFoundContent !== undefined ? (
            notFoundContent
          ) : (
            <>
              {EMPTY_INBOX_ICON_NODE}
              <Typography variant="body2" color="text.secondary">
                暂无匹配选项
              </Typography>
            </>
          )}
        </DropdownEmptyState>
      );
    }

    const rowHeightStyle: React.CSSProperties = useVirtual
      ? { minHeight: listItemHeight, height: listItemHeight }
      : { minHeight: listItemHeight, paddingTop: 6, paddingBottom: 6 };

    const groupHeightStyle: React.CSSProperties | undefined = useVirtual
      ? { height: listItemHeight }
      : undefined;

    return (
      <DropdownList
        ref={listRef}
        id={listboxId}
        role="listbox"
        aria-multiselectable={isMultiple || undefined}
        onScroll={handleScroll}
        style={{ maxHeight: listHeight }}
      >
        {useVirtual && virtualRange && virtualRange.topPadding > 0 ? (
          <div style={{ height: virtualRange.topPadding, flexShrink: 0 }} />
        ) : null}

        {visibleSlice.map(({ row, rowIndex }) => {
          if (row.type === 'group') {
            return (
              <DropdownGroupHeader
                key={row.key}
                role="presentation"
                data-select-group="true"
                style={groupHeightStyle}
              >
                {row.label}
              </DropdownGroupHeader>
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

          const rowStyle = row.data.style
            ? { ...rowHeightStyle, ...row.data.style }
            : rowHeightStyle;

          return (
            <DropdownOptionRow
              key={row.key}
              id={`${listboxId}-opt-${rowIndex}`}
              role="option"
              aria-selected={isSelected}
              aria-disabled={isDisabled || undefined}
              data-row-index={rowIndex}
              data-option-value={row.value !== undefined ? String(row.value) : ''}
              data-selected={isSelected ? 'true' : 'false'}
              data-active={isActive ? 'true' : 'false'}
              data-grouped={row.groupLabel !== undefined ? 'true' : undefined}
              title={row.title}
              className={[
                'MuiMenuItem-root',
                isSelected ? 'Mui-selected' : '',
                isDisabled ? 'Mui-disabled' : '',
                row.data.className,
              ]
                .filter(Boolean)
                .join(' ')}
              style={rowStyle}
              onMouseDown={preventMouseDownDefault}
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
            >
              <DropdownOptionLabel>{renderedContent}</DropdownOptionLabel>
              {isMultiple && isSelected ? (
                <DropdownCheckSlot>
                  {menuItemSelectedIcon !== undefined
                    ? menuItemSelectedIcon
                    : CHECK_ICON_NODE}
                </DropdownCheckSlot>
              ) : null}
            </DropdownOptionRow>
          );
        })}

        {useVirtual && virtualRange && virtualRange.bottomPadding > 0 ? (
          <div style={{ height: virtualRange.bottomPadding, flexShrink: 0 }} />
        ) : null}
      </DropdownList>
    );
  };

  const menuElement = renderMenuBody();
  const finalContent = popupRender ? popupRender(menuElement) : menuElement;

  return (
    <Popper
      open={open && Boolean(anchorEl)}
      anchorEl={anchorEl}
      placement={popperPlacement}
      transition
      modifiers={POPPER_MODIFIERS}
      sx={POPPER_SX}
    >
      {({ TransitionProps }) => (
        <Grow
          {...TransitionProps}
          timeout={{ enter: 160, exit: 110 }}
          style={{ transformOrigin }}
        >
          <div>
            <ClickAwayListener onClickAway={handleClickAway}>
              <DropdownPaper
                ref={popupPaperRef}
                elevation={8}
                className={popupClassName}
                data-select-popup="true"
                style={popupWidthStyle}
                onBlurCapture={onPopupBlurCapture}
              >
                {finalContent}
              </DropdownPaper>
            </ClickAwayListener>
          </div>
        </Grow>
      )}
    </Popper>
  );
});

SelectDropdownInner.displayName = 'SelectDropdown';

export const SelectDropdown = memo(SelectDropdownInner);
