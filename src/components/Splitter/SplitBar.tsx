import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { alpha, styled } from '@mui/material/styles';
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
import { splitterClasses } from './splitterClasses';

export interface SplitBarProps {
  index: number;
  layout: SplitterLayout;
  isRtl: boolean;
  lazy: boolean;
  containerSize: number;
  beforeSize: number;
  afterSize: number;
  valueMinPct?: number;
  valueMaxPct?: number;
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

const ICON_SX = { fontSize: 15 } as const;
const CHEVRON_LEFT_ICON = <ChevronLeftRoundedIcon sx={ICON_SX} />;
const CHEVRON_RIGHT_ICON = <ChevronRightRoundedIcon sx={ICON_SX} />;
const ARROW_UP_ICON = <KeyboardArrowUpRoundedIcon sx={ICON_SX} />;
const ARROW_DOWN_ICON = <KeyboardArrowDownRoundedIcon sx={ICON_SX} />;

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const TRANSIENT_PROPS = new Set([
  'isHorizontal',
  'isHighlighted',
  'isDragging',
  'isHovered',
  'isFocused',
  'resizable',
  'lazy',
  'isAtVisualLeft',
  'isAtVisualRight',
  'beforeCollapsed',
  'afterCollapsed',
  'showBothButtons',
  'hasSingleStartOnly',
  'hasSingleEndOnly',
  'visible',
]);

const shouldForwardProp = (prop: PropertyKey) =>
  typeof prop === 'string' && !TRANSIENT_PROPS.has(prop);

const SplitBarRoot = styled('div', { shouldForwardProp })<{
  isHorizontal: boolean;
  isDragging: boolean;
  isHovered: boolean;
  isFocused: boolean;
}>(({ isHorizontal, isDragging, isHovered, isFocused }) => ({
  position: 'relative',
  flex: 'none',
  width: isHorizontal ? 0 : '100%',
  height: isHorizontal ? '100%' : 0,
  userSelect: 'none',
  zIndex: isDragging ? 8 : isHovered || isFocused ? 5 : 2,
}));

const SplitBarDragger = styled('div', { shouldForwardProp })<{
  isHorizontal: boolean;
  resizable: boolean;
  isHighlighted: boolean;
  isDragging: boolean;
  lazy: boolean;
  isAtVisualLeft: boolean;
  isAtVisualRight: boolean;
  beforeCollapsed: boolean;
  afterCollapsed: boolean;
}>(
  ({
    theme,
    isHorizontal,
    resizable,
    isHighlighted,
    isDragging,
    lazy,
    isAtVisualLeft,
    isAtVisualRight,
    beforeCollapsed,
    afterCollapsed,
  }) => {
    const activeColor = theme.palette.primary.main;
    const hairlineColor = theme.palette.divider;

    return {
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
      cursor: resizable ? (isHorizontal ? 'col-resize' : 'row-resize') : 'default',
      touchAction: 'none',
      outline: 'none',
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
        backgroundColor: isHighlighted
          ? lazy && isDragging
            ? alpha(activeColor, 0.42)
            : activeColor
          : hairlineColor,
        transition: 'background-color 140ms ease',
      },
      '&:focus-visible::before': {
        backgroundColor: activeColor,
      },
    };
  },
);

const SplitBarDraggerIcon = styled('div', { shouldForwardProp })<{
  isHighlighted: boolean;
}>(({ theme, isHighlighted }) => ({
  position: 'relative',
  zIndex: 1,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  pointerEvents: 'none',
  color: isHighlighted
    ? theme.palette.primary.main
    : alpha(theme.palette.text.secondary, theme.palette.mode === 'dark' ? 0.55 : 0.45),
  transition: 'color 140ms ease, transform 140ms ease',
}));

const SplitBarGripPill = styled('div', { shouldForwardProp })<{
  isHorizontal: boolean;
  isHighlighted: boolean;
}>(({ theme, isHorizontal, isHighlighted }) => {
  const activeColor = theme.palette.primary.main;
  const idleColor = alpha(
    theme.palette.text.secondary,
    theme.palette.mode === 'dark' ? 0.55 : 0.4,
  );
  return {
    width: isHorizontal ? '3px' : '22px',
    height: isHorizontal ? '22px' : '3px',
    borderRadius: '999px',
    backgroundColor: isHighlighted ? activeColor : idleColor,
    boxShadow: isHighlighted
      ? `0 0 0 2px ${alpha(activeColor, theme.palette.mode === 'dark' ? 0.25 : 0.18)}`
      : 'none',
    transition: 'background-color 140ms ease, box-shadow 140ms ease',
  };
});

const LazyGhostBar = styled('div', { shouldForwardProp })<{
  isHorizontal: boolean;
}>(({ theme, isHorizontal }) => {
  const activeColor = theme.palette.primary.main;
  return {
    position: 'absolute',
    pointerEvents: 'none',
    zIndex: 12,
    willChange: 'transform',
    ...(isHorizontal
      ? {
          top: 0,
          bottom: 0,
          left: 0,
          width: '3px',
        }
      : {
          left: 0,
          right: 0,
          top: 0,
          height: '3px',
        }),
    backgroundColor: activeColor,
    boxShadow: `0 0 0 3px ${alpha(activeColor, theme.palette.mode === 'dark' ? 0.28 : 0.18)}`,
  };
});

const CollapseButtonsStack = styled('div', { shouldForwardProp })<{
  isHorizontal: boolean;
  isAtVisualLeft: boolean;
  isAtVisualRight: boolean;
  beforeCollapsed: boolean;
  afterCollapsed: boolean;
  showBothButtons: boolean;
  hasSingleStartOnly: boolean;
  hasSingleEndOnly: boolean;
}>(
  ({
    isHorizontal,
    isAtVisualLeft,
    isAtVisualRight,
    beforeCollapsed,
    afterCollapsed,
    showBothButtons,
    hasSingleStartOnly,
    hasSingleEndOnly,
  }) => {
    const horizontalShift = isAtVisualLeft
      ? 'translate(4px, -50%)'
      : isAtVisualRight
        ? 'translate(calc(-100% - 4px), -50%)'
        : 'translate(-50%, -50%)';
    const verticalShift = beforeCollapsed
      ? 'translate(-50%, 4px)'
      : afterCollapsed
        ? 'translate(-50%, calc(-100% - 4px))'
        : 'translate(-50%, -50%)';

    return {
      position: 'absolute',
      ...(isHorizontal
        ? {
            top: '50%',
            left: 0,
            transform: horizontalShift,
            display: 'flex',
            flexDirection: 'column',
            gap: showBothButtons ? '34px' : 0,
            paddingBottom: hasSingleStartOnly ? '56px' : 0,
            paddingTop: hasSingleEndOnly ? '56px' : 0,
          }
        : {
            left: '50%',
            top: 0,
            transform: verticalShift,
            display: 'flex',
            flexDirection: 'row',
            gap: showBothButtons ? '34px' : 0,
            paddingRight: hasSingleStartOnly ? '56px' : 0,
            paddingLeft: hasSingleEndOnly ? '56px' : 0,
          }),
      pointerEvents: 'none',
      zIndex: 6,
    };
  },
);

const CollapseTriggerButton = styled('button', { shouldForwardProp })<{
  isHorizontal: boolean;
  visible: boolean;
}>(({ theme, isHorizontal, visible }) => {
  const isDark = theme.palette.mode === 'dark';
  const activeColor = theme.palette.primary.main;
  return {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: isHorizontal ? 18 : 26,
    height: isHorizontal ? 26 : 18,
    padding: 0,
    borderRadius:
      typeof theme.shape.borderRadius === 'number'
        ? Math.max(4, theme.shape.borderRadius - 1)
        : theme.shape.borderRadius,
    border: `1px solid ${theme.palette.divider}`,
    backgroundColor: theme.palette.background.paper,
    color: theme.palette.text.secondary,
    cursor: 'pointer',
    boxShadow: theme.shadows[isDark ? 3 : 1],
    opacity: visible ? 1 : 0,
    pointerEvents: visible ? 'auto' : 'none',
    transition:
      'opacity 150ms cubic-bezier(0.16, 1, 0.3, 1), background-color 140ms ease, color 140ms ease, border-color 140ms ease, transform 140ms ease',
    '&:hover': {
      color: activeColor,
      borderColor: activeColor,
      backgroundColor: alpha(activeColor, isDark ? 0.16 : 0.08),
    },
    '&:focus-visible': {
      outline: `2px solid ${activeColor}`,
      outlineOffset: 1,
      opacity: 1,
    },
  };
});

function areCapabilitiesEqual(
  a: SplitBarCapabilities,
  b: SplitBarCapabilities,
): boolean {
  return (
    a.resizable === b.resizable &&
    a.startAction === b.startAction &&
    a.startTargetIndex === b.startTargetIndex &&
    a.endAction === b.endAction &&
    a.endTargetIndex === b.endTargetIndex &&
    a.startIconMode === b.startIconMode &&
    a.endIconMode === b.endIconMode
  );
}

function areSplitBarPropsEqual(
  prev: Readonly<SplitBarProps>,
  next: Readonly<SplitBarProps>,
): boolean {
  return (
    prev.index === next.index &&
    prev.layout === next.layout &&
    prev.isRtl === next.isRtl &&
    prev.lazy === next.lazy &&
    prev.containerSize === next.containerSize &&
    Math.abs(prev.beforeSize - next.beforeSize) <= 0.05 &&
    Math.abs(prev.afterSize - next.afterSize) <= 0.05 &&
    prev.valueMinPct === next.valueMinPct &&
    prev.valueMaxPct === next.valueMaxPct &&
    prev.beforeCollapsed === next.beforeCollapsed &&
    prev.afterCollapsed === next.afterCollapsed &&
    areCapabilitiesEqual(prev.capabilities, next.capabilities) &&
    prev.draggerIcon === next.draggerIcon &&
    prev.collapsibleIcon === next.collapsibleIcon &&
    prev.classNames === next.classNames &&
    prev.styles === next.styles &&
    prev.onDragStart === next.onDragStart &&
    prev.onDragMove === next.onDragMove &&
    prev.onDragEnd === next.onDragEnd &&
    prev.onCollapseClick === next.onCollapseClick &&
    prev.onKeyboardStep === next.onKeyboardStep
  );
}

const SplitBarInner: React.FC<SplitBarProps> = ({
  index,
  layout,
  isRtl,
  lazy,
  containerSize,
  beforeSize,
  valueMinPct = 0,
  valueMaxPct = 100,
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
  const isHorizontal = layout === 'horizontal';

  const [isDragging, setIsDragging] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const lazyGhostRef = useRef<HTMLDivElement | null>(null);
  const dragOriginRef = useRef<number>(0);
  const latestRawDeltaRef = useRef<number>(0);
  const isDraggingRef = useRef<boolean>(false);
  const activePointerIdRef = useRef<number | null>(null);
  const prevBodyStylesRef = useRef<{ userSelect: string; cursor: string } | null>(null);

  const callbacksRef = useRef({
    onDragStart,
    onDragMove,
    onDragEnd,
  });
  useIsomorphicLayoutEffect(() => {
    callbacksRef.current = { onDragStart, onDragMove, onDragEnd };
  }, [onDragStart, onDragMove, onDragEnd]);

  const restoreBodyStyles = useCallback(() => {
    if (prevBodyStylesRef.current !== null) {
      document.body.style.userSelect = prevBodyStylesRef.current.userSelect;
      document.body.style.cursor = prevBodyStylesRef.current.cursor;
      prevBodyStylesRef.current = null;
    }
  }, []);

  const updateLazyGhostTransform = useCallback(
    (offset: number) => {
      const ghost = lazyGhostRef.current;
      if (!ghost) return;
      ghost.style.transform = isHorizontal
        ? `translate3d(${offset - 1}px, 0, 0)`
        : `translate3d(0, ${offset - 1}px, 0)`;
    },
    [isHorizontal],
  );

  const stopDragging = useCallback(
    (finalDelta: number, cancelled = false) => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      activePointerIdRef.current = null;
      setIsDragging(false);
      restoreBodyStyles();
      callbacksRef.current.onDragEnd(index, cancelled ? 0 : finalDelta, cancelled);
    },
    [index, restoreBodyStyles],
  );

  useEffect(() => {
    if (!isDragging) return undefined;

    if (lazy) {
      updateLazyGhostTransform(0);
    }

    const isMatchingPointer = (e: PointerEvent) =>
      activePointerIdRef.current === null || e.pointerId === activePointerIdRef.current;

    const handlePointerMove = (e: PointerEvent) => {
      if (!isMatchingPointer(e)) return;
      const currentPos = isHorizontal ? e.clientX : e.clientY;
      const rawDelta = currentPos - dragOriginRef.current;
      latestRawDeltaRef.current = rawDelta;
      const clampedDelta = callbacksRef.current.onDragMove(index, rawDelta);
      if (lazy) {
        updateLazyGhostTransform(clampedDelta);
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!isMatchingPointer(e)) return;
      stopDragging(latestRawDeltaRef.current, false);
    };

    const handlePointerCancel = (e: PointerEvent) => {
      if (!isMatchingPointer(e)) return;
      stopDragging(0, true);
    };

    const handleEscapeCancel = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        stopDragging(0, true);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    window.addEventListener('keydown', handleEscapeCancel, { capture: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
      window.removeEventListener('keydown', handleEscapeCancel, { capture: true });
      if (isDraggingRef.current) {
        isDraggingRef.current = false;
        activePointerIdRef.current = null;
        restoreBodyStyles();
        callbacksRef.current.onDragEnd(index, 0, true);
      }
    };
  }, [
    index,
    isDragging,
    isHorizontal,
    lazy,
    restoreBodyStyles,
    stopDragging,
    updateLazyGhostTransform,
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!capabilities.resizable) return;
    if (isDraggingRef.current) return;
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-splitter-collapse-btn="true"]')) return;

    e.preventDefault();
    e.stopPropagation();

    dragOriginRef.current = isHorizontal ? e.clientX : e.clientY;
    latestRawDeltaRef.current = 0;
    activePointerIdRef.current = e.pointerId;
    isDraggingRef.current = true;
    setIsDragging(true);

    prevBodyStylesRef.current = {
      userSelect: document.body.style.userSelect,
      cursor: document.body.style.cursor,
    };
    document.body.style.userSelect = 'none';
    document.body.style.cursor = isHorizontal ? 'col-resize' : 'row-resize';

    callbacksRef.current.onDragStart(index);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!capabilities.resizable) return;
    if (e.key === 'Enter' || e.key === ' ') {
      if (capabilities.startAction) {
        e.preventDefault();
        e.stopPropagation();
        onCollapseClick(index, 'start');
      } else if (capabilities.endAction) {
        e.preventDefault();
        e.stopPropagation();
        onCollapseClick(index, 'end');
      }
      return;
    }

    const delta = computeKeyboardStepDelta(
      e.key,
      e.shiftKey,
      layout,
      containerSize,
      isRtl,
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

  const isHighlighted = capabilities.resizable && (isHovered || isFocused || isDragging);

  const renderStartIcon = () => {
    if (collapsibleIcon?.start) return collapsibleIcon.start;
    if (isHorizontal) {
      return isRtl ? CHEVRON_RIGHT_ICON : CHEVRON_LEFT_ICON;
    }
    return ARROW_UP_ICON;
  };

  const renderEndIcon = () => {
    if (collapsibleIcon?.end) return collapsibleIcon.end;
    if (isHorizontal) {
      return isRtl ? CHEVRON_LEFT_ICON : CHEVRON_RIGHT_ICON;
    }
    return ARROW_DOWN_ICON;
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

  const isAtVisualLeft = isHorizontal && (isRtl ? afterCollapsed : beforeCollapsed);
  const isAtVisualRight = isHorizontal && (isRtl ? beforeCollapsed : afterCollapsed);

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

  const valueNowPct =
    containerSize > 0
      ? Math.min(100, Math.max(0, Math.round((beforeSize / containerSize) * 100)))
      : 0;

  return (
    <SplitBarRoot
      isHorizontal={isHorizontal}
      isDragging={isDragging}
      isHovered={isHovered}
      isFocused={isFocused}
      className={`${splitterClasses.bar} MuiSplitter-bar`}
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
    >
      {/* Interactive separator / dragger hit area */}
      <SplitBarDragger
        role="separator"
        aria-label={
          isHorizontal
            ? `调整第 ${index + 1} 条垂直分隔栏`
            : `调整第 ${index + 1} 条水平分隔栏`
        }
        aria-orientation={isHorizontal ? 'vertical' : 'horizontal'}
        aria-valuenow={valueNowPct}
        aria-valuemin={valueMinPct}
        aria-valuemax={valueMaxPct}
        aria-disabled={!capabilities.resizable}
        tabIndex={capabilities.resizable ? 0 : -1}
        className={['MuiSplitter-bar-dragger', classNames?.dragger]
          .filter(Boolean)
          .join(' ')}
        style={styles?.dragger}
        onPointerDown={handlePointerDown}
        onKeyDown={handleKeyDown}
        isHorizontal={isHorizontal}
        resizable={capabilities.resizable}
        isHighlighted={isHighlighted}
        isDragging={isDragging}
        lazy={lazy}
        isAtVisualLeft={isAtVisualLeft}
        isAtVisualRight={isAtVisualRight}
        beforeCollapsed={beforeCollapsed}
        afterCollapsed={afterCollapsed}
      >
        {/* Center grip pill or custom draggerIcon */}
        {capabilities.resizable && !beforeCollapsed && !afterCollapsed ? (
          <SplitBarDraggerIcon
            isHighlighted={isHighlighted}
            className={['MuiSplitter-bar-dragger-icon', classNames?.draggerIcon]
              .filter(Boolean)
              .join(' ')}
            style={styles?.draggerIcon}
          >
            {draggerIcon ?? (
              <SplitBarGripPill
                isHorizontal={isHorizontal}
                isHighlighted={isHighlighted}
              />
            )}
          </SplitBarDraggerIcon>
        ) : null}
      </SplitBarDragger>

      {/* Lazy-mode preview ghost bar (mutated directly via ref for 0 re-renders per frame) */}
      {lazy && isDragging ? (
        <LazyGhostBar
          ref={lazyGhostRef}
          isHorizontal={isHorizontal}
          data-splitter-lazy-ghost={index}
          style={{
            transform: isHorizontal
              ? 'translate3d(-1px, 0, 0)'
              : 'translate3d(0, -1px, 0)',
          }}
        />
      ) : null}

      {/* Quick collapse / expand trigger buttons */}
      {capabilities.startAction !== null || capabilities.endAction !== null ? (
        <CollapseButtonsStack
          isHorizontal={isHorizontal}
          isAtVisualLeft={isAtVisualLeft}
          isAtVisualRight={isAtVisualRight}
          beforeCollapsed={beforeCollapsed}
          afterCollapsed={afterCollapsed}
          showBothButtons={showBothButtons}
          hasSingleStartOnly={hasSingleStartOnly}
          hasSingleEndOnly={hasSingleEndOnly}
        >
          {capabilities.startAction !== null &&
          capabilities.startIconMode !== false ? (
            <CollapseTriggerButton
              type="button"
              isHorizontal={isHorizontal}
              visible={startVisible}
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
                if (isDraggingRef.current) return;
                onCollapseClick(index, 'start');
              }}
            >
              {renderStartIcon()}
            </CollapseTriggerButton>
          ) : null}

          {capabilities.endAction !== null && capabilities.endIconMode !== false ? (
            <CollapseTriggerButton
              type="button"
              isHorizontal={isHorizontal}
              visible={endVisible}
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
                if (isDraggingRef.current) return;
                onCollapseClick(index, 'end');
              }}
            >
              {renderEndIcon()}
            </CollapseTriggerButton>
          ) : null}
        </CollapseButtonsStack>
      ) : null}
    </SplitBarRoot>
  );
};

SplitBarInner.displayName = 'SplitBar';

export const SplitBar = React.memo(SplitBarInner, areSplitBarPropsEqual);
