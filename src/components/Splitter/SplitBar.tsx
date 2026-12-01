import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Box } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import KeyboardArrowUpRoundedIcon from '@mui/icons-material/KeyboardArrowUpRounded';
import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded';
import type {
  SplitBarCapabilities,
  SplitterCollapsibleIcon,
  SplitterLayout,
  SplitterSemanticClassNames,
  SplitterSemanticStyles,
} from './types';
import { computeKeyboardStepDelta } from './core/splitterCore';

export interface SplitBarProps {
  index: number;
  layout: SplitterLayout;
  isRtl: boolean;
  lazy: boolean;
  containerSize: number;
  beforeSize: number;
  afterSize: number;
  beforeCollapsed: boolean;
  afterCollapsed: boolean;
  capabilities: SplitBarCapabilities;
  draggerIcon?: React.ReactNode;
  collapsibleIcon?: SplitterCollapsibleIcon;
  classNames?: SplitterSemanticClassNames;
  styles?: SplitterSemanticStyles;
  onDragStart: (barIndex: number) => void;
  onDragMove: (barIndex: number, rawVisualDelta: number) => number;
  onDragEnd: (barIndex: number, rawVisualDelta: number, cancelled?: boolean) => void;
  onCollapseClick: (barIndex: number, direction: 'start' | 'end') => void;
  onKeyboardStep: (barIndex: number, visualDelta: number) => void;
}

export const SplitBar: React.FC<SplitBarProps> = ({
  index,
  layout,
  isRtl,
  lazy,
  containerSize,
  beforeSize,
  beforeCollapsed,
  afterCollapsed,
  capabilities,
  draggerIcon,
  collapsibleIcon,
  classNames,
  styles,
  onDragStart,
  onDragMove,
  onDragEnd,
  onCollapseClick,
  onKeyboardStep,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const isHorizontal = layout === 'horizontal';

  const [isDragging, setIsDragging] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [lazyOffset, setLazyOffset] = useState(0);

  const dragOriginRef = useRef<number>(0);
  const latestRawDeltaRef = useRef<number>(0);
  const isDraggingRef = useRef<boolean>(false);

  const callbacksRef = useRef({
    onDragStart,
    onDragMove,
    onDragEnd,
  });
  callbacksRef.current = { onDragStart, onDragMove, onDragEnd };

  const stopDragging = useCallback(
    (finalDelta: number, cancelled = false) => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      setIsDragging(false);
      setLazyOffset(0);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      callbacksRef.current.onDragEnd(index, cancelled ? 0 : finalDelta, cancelled);
    },
    [index],
  );

  useEffect(() => {
    if (!isDragging) return undefined;

    const handlePointerMove = (e: PointerEvent) => {
      const currentPos = isHorizontal ? e.clientX : e.clientY;
      const rawDelta = currentPos - dragOriginRef.current;
      latestRawDeltaRef.current = rawDelta;
      const clampedDelta = callbacksRef.current.onDragMove(index, rawDelta);
      if (lazy) {
        setLazyOffset(clampedDelta);
      }
    };

    const handlePointerUp = () => {
      stopDragging(latestRawDeltaRef.current, false);
    };

    const handleEscapeCancel = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        stopDragging(0, true);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    window.addEventListener('keydown', handleEscapeCancel);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('keydown', handleEscapeCancel);
      if (isDraggingRef.current) {
        document.body.style.userSelect = '';
        document.body.style.cursor = '';
      }
    };
  }, [index, isDragging, isHorizontal, lazy, stopDragging]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!capabilities.resizable) return;
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-splitter-collapse-btn="true"]')) return;

    e.preventDefault();
    e.stopPropagation();

    dragOriginRef.current = isHorizontal ? e.clientX : e.clientY;
    latestRawDeltaRef.current = 0;
    isDraggingRef.current = true;
    setIsDragging(true);
    setLazyOffset(0);

    document.body.style.userSelect = 'none';
    document.body.style.cursor = isHorizontal ? 'col-resize' : 'row-resize';

    callbacksRef.current.onDragStart(index);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!capabilities.resizable) return;
    if (e.key === 'Enter' || e.key === ' ') {
      if (capabilities.startAction) {
        e.preventDefault();
        onCollapseClick(index, 'start');
      } else if (capabilities.endAction) {
        e.preventDefault();
        onCollapseClick(index, 'end');
      }
      return;
    }

    const delta = computeKeyboardStepDelta(
      e.key,
      e.shiftKey,
      layout,
      containerSize,
    );
    if (delta !== null) {
      e.preventDefault();
      e.stopPropagation();
      onKeyboardStep(index, delta);
    }
  };

  const startVisible =
    capabilities.startAction !== null &&
    capabilities.startIconMode !== false &&
    (capabilities.startIconMode === true ||
      afterCollapsed ||
      isHovered ||
      isFocused ||
      isDragging);

  const endVisible =
    capabilities.endAction !== null &&
    capabilities.endIconMode !== false &&
    (capabilities.endIconMode === true ||
      beforeCollapsed ||
      isHovered ||
      isFocused ||
      isDragging);

  const showBothButtons =
    capabilities.startAction !== null &&
    capabilities.endAction !== null &&
    capabilities.startIconMode !== false &&
    capabilities.endIconMode !== false;

  const hairlineColor = isDark
    ? 'rgba(148, 163, 184, 0.22)'
    : 'rgba(15, 23, 42, 0.12)';
  const gripIdleColor = isDark
    ? 'rgba(148, 163, 184, 0.45)'
    : 'rgba(15, 23, 42, 0.26)';
  const activeColor = theme.palette.primary.main;
  const isHighlighted = capabilities.resizable && (isHovered || isFocused || isDragging);

  const renderStartIcon = () => {
    if (collapsibleIcon?.start) return collapsibleIcon.start;
    if (isHorizontal) {
      return isRtl ? (
        <ChevronRightRoundedIcon sx={{ fontSize: 15 }} />
      ) : (
        <ChevronLeftRoundedIcon sx={{ fontSize: 15 }} />
      );
    }
    return <KeyboardArrowUpRoundedIcon sx={{ fontSize: 15 }} />;
  };

  const renderEndIcon = () => {
    if (collapsibleIcon?.end) return collapsibleIcon.end;
    if (isHorizontal) {
      return isRtl ? (
        <ChevronLeftRoundedIcon sx={{ fontSize: 15 }} />
      ) : (
        <ChevronRightRoundedIcon sx={{ fontSize: 15 }} />
      );
    }
    return <KeyboardArrowDownRoundedIcon sx={{ fontSize: 15 }} />;
  };

  const getButtonAriaLabel = (direction: 'start' | 'end') => {
    const action =
      direction === 'start' ? capabilities.startAction : capabilities.endAction;
    if (direction === 'start') {
      return action === 'expand'
        ? `展开第 ${index + 2} 个面板`
        : `折叠第 ${index + 1} 个面板`;
    }
    return action === 'expand'
      ? `展开第 ${index + 1} 个面板`
      : `折叠第 ${index + 2} 个面板`;
  };

  // Shift collapse controls slightly inward when flush against container boundaries
  // so restore buttons are never clipped at x = 0 or x = containerSize.
  const isAtVisualLeft = isHorizontal && (isRtl ? afterCollapsed : beforeCollapsed);
  const isAtVisualRight = isHorizontal && (isRtl ? beforeCollapsed : afterCollapsed);

  const buttonAxisShift = isAtVisualLeft
    ? 'translate(4px, -50%)'
    : isAtVisualRight
      ? 'translate(calc(-100% - 4px), -50%)'
      : 'translate(-50%, -50%)';

  const buttonVerticalShift = beforeCollapsed
    ? 'translate(-50%, 4px)'
    : afterCollapsed
      ? 'translate(-50%, calc(-100% - 4px))'
      : 'translate(-50%, -50%)';

  const hasSingleStartOnly =
    !beforeCollapsed &&
    !afterCollapsed &&
    capabilities.startAction !== null &&
    capabilities.startIconMode !== false &&
    (capabilities.endAction === null || capabilities.endIconMode === false);

  const hasSingleEndOnly =
    !beforeCollapsed &&
    !afterCollapsed &&
    capabilities.endAction !== null &&
    capabilities.endIconMode !== false &&
    (capabilities.startAction === null || capabilities.startIconMode === false);

  const collapseBtnSx = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: isHorizontal ? 18 : 26,
    height: isHorizontal ? 26 : 18,
    p: 0,
    borderRadius: '5px',
    border: `1px solid ${isDark ? 'rgba(148, 163, 184, 0.28)' : '#CBD5E1'}`,
    bgcolor: theme.palette.background.paper,
    color: theme.palette.text.secondary,
    cursor: 'pointer',
    boxShadow: isDark
      ? '0 2px 6px rgba(0, 0, 0, 0.4)'
      : '0 1px 4px rgba(15, 23, 42, 0.1)',
    transition:
      'opacity 150ms cubic-bezier(0.16, 1, 0.3, 1), background-color 140ms ease, color 140ms ease, border-color 140ms ease, transform 140ms ease',
    '&:hover': {
      color: activeColor,
      borderColor: activeColor,
      bgcolor: alpha(activeColor, isDark ? 0.16 : 0.08),
    },
    '&:focus-visible': {
      outline: `2px solid ${activeColor}`,
      outlineOffset: 1,
      opacity: 1,
    },
  };

  const valueNowPct =
    containerSize > 0 ? Math.round((beforeSize / containerSize) * 100) : 0;

  return (
    <Box
      className="MuiSplitter-bar"
      data-splitter-bar={index}
      data-dragging={isDragging ? 'true' : 'false'}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsFocused(false);
        }
      }}
      sx={{
        position: 'relative',
        flex: 'none',
        width: isHorizontal ? 0 : '100%',
        height: isHorizontal ? '100%' : 0,
        userSelect: 'none',
        zIndex: isDragging ? 8 : isHovered || isFocused ? 5 : 2,
      }}
    >
      {/* Interactive separator / dragger hit area */}
      <Box
        role="separator"
        aria-label={isHorizontal ? `调整第 ${index + 1} 条垂直分隔栏` : `调整第 ${index + 1} 条水平分隔栏`}
        aria-orientation={isHorizontal ? 'vertical' : 'horizontal'}
        aria-valuenow={valueNowPct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-disabled={!capabilities.resizable}
        tabIndex={capabilities.resizable ? 0 : -1}
        className={['MuiSplitter-bar-dragger', classNames?.dragger]
          .filter(Boolean)
          .join(' ')}
        style={styles?.dragger}
        onPointerDown={handlePointerDown}
        onKeyDown={handleKeyDown}
        sx={{
          position: 'absolute',
          ...(isHorizontal
            ? {
                top: 0,
                bottom: 0,
                left: isAtVisualLeft ? 0 : isAtVisualRight ? '-14px' : '-7px',
                width: '14px',
              }
            : {
                left: 0,
                right: 0,
                top: beforeCollapsed ? 0 : afterCollapsed ? '-14px' : '-7px',
                height: '14px',
              }),
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: capabilities.resizable
            ? isHorizontal
              ? 'col-resize'
              : 'row-resize'
            : 'default',
          touchAction: 'none',
          outline: 'none',
          // Full-length hairline track (use explicit px strings so MUI sx does not treat 1 as 100%)
          '&::before': {
            content: '""',
            position: 'absolute',
            ...(isHorizontal
              ? {
                  top: 0,
                  bottom: 0,
                  left: isAtVisualLeft ? 0 : isAtVisualRight ? 'auto' : '50%',
                  right: isAtVisualRight ? 0 : 'auto',
                  transform:
                    isAtVisualLeft || isAtVisualRight ? 'none' : 'translateX(-50%)',
                  width: isHighlighted ? '2px' : '1px',
                }
              : {
                  left: 0,
                  right: 0,
                  top: beforeCollapsed ? 0 : afterCollapsed ? 'auto' : '50%',
                  bottom: afterCollapsed ? 0 : 'auto',
                  transform:
                    beforeCollapsed || afterCollapsed ? 'none' : 'translateY(-50%)',
                  height: isHighlighted ? '2px' : '1px',
                }),
            bgcolor: isHighlighted
              ? lazy && isDragging
                ? alpha(activeColor, 0.42)
                : activeColor
              : hairlineColor,
            transition: 'background-color 140ms ease',
          },
          '&:focus-visible::before': {
            bgcolor: activeColor,
          },
        }}
      >
        {/* Center grip pill or custom draggerIcon */}
        {capabilities.resizable && !beforeCollapsed && !afterCollapsed && (
          <Box
            className={['MuiSplitter-bar-dragger-icon', classNames?.draggerIcon]
              .filter(Boolean)
              .join(' ')}
            style={styles?.draggerIcon}
            sx={{
              position: 'relative',
              zIndex: 1,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
              color: isHighlighted ? activeColor : gripIdleColor,
              transition: 'color 140ms ease, transform 140ms ease',
            }}
          >
            {draggerIcon ?? (
              <Box
                sx={{
                  width: isHorizontal ? '3px' : '22px',
                  height: isHorizontal ? '22px' : '3px',
                  borderRadius: '999px',
                  bgcolor: isHighlighted ? activeColor : gripIdleColor,
                  boxShadow: isHighlighted
                    ? `0 0 0 2px ${alpha(activeColor, isDark ? 0.25 : 0.18)}`
                    : 'none',
                  transition: 'background-color 140ms ease, box-shadow 140ms ease',
                }}
              />
            )}
          </Box>
        )}
      </Box>

      {/* Lazy-mode preview ghost bar */}
      {lazy && isDragging && (
        <Box
          data-splitter-lazy-ghost={index}
          sx={{
            position: 'absolute',
            pointerEvents: 'none',
            zIndex: 12,
            ...(isHorizontal
              ? {
                  top: 0,
                  bottom: 0,
                  left: 0,
                  width: 3,
                  transform: `translate3d(${lazyOffset - 1}px, 0, 0)`,
                }
              : {
                  left: 0,
                  right: 0,
                  top: 0,
                  height: 3,
                  transform: `translate3d(0, ${lazyOffset - 1}px, 0)`,
                }),
            bgcolor: activeColor,
            boxShadow: `0 0 0 3px ${alpha(activeColor, isDark ? 0.28 : 0.18)}`,
          }}
        />
      )}

      {/* Quick collapse / expand trigger buttons */}
      {(capabilities.startAction !== null || capabilities.endAction !== null) && (
        <Box
          sx={{
            position: 'absolute',
            ...(isHorizontal
              ? {
                  top: '50%',
                  left: 0,
                  transform: buttonAxisShift,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: showBothButtons ? '34px' : 0,
                  pb: hasSingleStartOnly ? '56px' : 0,
                  pt: hasSingleEndOnly ? '56px' : 0,
                }
              : {
                  left: '50%',
                  top: 0,
                  transform: buttonVerticalShift,
                  display: 'flex',
                  flexDirection: 'row',
                  gap: showBothButtons ? '34px' : 0,
                  pr: hasSingleStartOnly ? '56px' : 0,
                  pl: hasSingleEndOnly ? '56px' : 0,
                }),
            pointerEvents: 'none',
            zIndex: 6,
          }}
        >
          {capabilities.startAction !== null &&
            capabilities.startIconMode !== false && (
              <Box
                component="button"
                type="button"
                data-splitter-collapse-btn="true"
                data-splitter-collapse-dir="start"
                data-splitter-collapse-action={capabilities.startAction}
                aria-label={getButtonAriaLabel('start')}
                className={[
                  'MuiSplitter-bar-collapse-btn',
                  'MuiSplitter-bar-collapse-btn-start',
                  classNames?.collapseButton,
                ]
                  .filter(Boolean)
                  .join(' ')}
                style={styles?.collapseButton}
                onClick={(e) => {
                  e.stopPropagation();
                  onCollapseClick(index, 'start');
                }}
                sx={{
                  ...collapseBtnSx,
                  opacity: startVisible ? 1 : 0,
                  pointerEvents: startVisible ? 'auto' : 'none',
                }}
              >
                {renderStartIcon()}
              </Box>
            )}

          {capabilities.endAction !== null &&
            capabilities.endIconMode !== false && (
              <Box
                component="button"
                type="button"
                data-splitter-collapse-btn="true"
                data-splitter-collapse-dir="end"
                data-splitter-collapse-action={capabilities.endAction}
                aria-label={getButtonAriaLabel('end')}
                className={[
                  'MuiSplitter-bar-collapse-btn',
                  'MuiSplitter-bar-collapse-btn-end',
                  classNames?.collapseButton,
                ]
                  .filter(Boolean)
                  .join(' ')}
                style={styles?.collapseButton}
                onClick={(e) => {
                  e.stopPropagation();
                  onCollapseClick(index, 'end');
                }}
                sx={{
                  ...collapseBtnSx,
                  opacity: endVisible ? 1 : 0,
                  pointerEvents: endVisible ? 'auto' : 'none',
                }}
              >
                {renderEndIcon()}
              </Box>
            )}
        </Box>
      )}
    </Box>
  );
};
