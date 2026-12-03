import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Box from '@mui/material/Box';
import { styled, useTheme, useThemeProps } from '@mui/material/styles';
import { splitterClasses } from './splitterClasses';
import type {
  NormalizedPanelMeta,
  SplitterLayout,
  SplitterPanelProps,
  SplitterProps,
} from './types';
import {
  computeCollapseSizes,
  computeDragSizes,
  getPanelBounds,
  getSplitBarCapabilities,
  isPanelCollapsed,
  normalizeCollapsible,
  resolvePanelSizes,
  sizesToPercentages,
} from './core/splitterCore';
import { SplitBar } from './SplitBar';
import { SplitterPanel } from './SplitterPanel';

interface ExtractedPanel {
  meta: NormalizedPanelMeta;
  element: React.ReactElement<SplitterPanelProps>;
  isSplitterPanel: boolean;
}

function areSizesClose(
  a: readonly number[],
  b: readonly number[],
  tolerance = 0.05,
): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (Math.abs(a[i] - b[i]) > tolerance) return false;
  }
  return true;
}

function collectPanelElements(
  children: React.ReactNode,
): React.ReactElement<SplitterPanelProps>[] {
  const result: React.ReactElement<SplitterPanelProps>[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === React.Fragment) {
      const fragProps = child.props as { children?: React.ReactNode };
      result.push(...collectPanelElements(fragProps.children));
      return;
    }
    result.push(child as React.ReactElement<SplitterPanelProps>);
  });
  return result;
}

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const SplitterRoot = styled('div', {
  name: 'MuiProSplitter',
  slot: 'Root',
  overridesResolver: (props, styles) => {
    const { ownerState } = props as { ownerState?: { layout: SplitterLayout } };
    return [
      styles.panel && { [`& .${splitterClasses.panel}`]: styles.panel },
      styles.bar && { [`& .${splitterClasses.bar}`]: styles.bar },
      ownerState?.layout === 'horizontal' && styles.horizontal,
      ownerState?.layout === 'vertical' && styles.vertical,
      styles.root,
    ].filter(Boolean);
  },
})<{ ownerState: { layout: SplitterLayout } }>({
  display: 'flex',
  alignItems: 'stretch',
  width: '100%',
  height: '100%',
  minWidth: 0,
  minHeight: 0,
  position: 'relative',
  boxSizing: 'border-box',
  '&[data-splitter-layout="horizontal"]': {
    flexDirection: 'row',
  },
  '&[data-splitter-layout="vertical"]': {
    flexDirection: 'column',
  },
});

const SplitterPanelSlot = styled(Box)({
  position: 'relative',
  minWidth: 0,
  minHeight: 0,
  overflow: 'auto',
  boxSizing: 'border-box',
  '&[data-dragging="true"]': {
    pointerEvents: 'none',
  },
  '&[data-collapsed="true"]': {
    overflow: 'hidden',
    visibility: 'hidden',
  },
});

interface SplitterComponent
  extends React.ForwardRefExoticComponent<
    SplitterProps & React.RefAttributes<HTMLDivElement>
  > {
  Panel: typeof SplitterPanel;
}

const SplitterInner = React.forwardRef<HTMLDivElement, SplitterProps>(
  function Splitter(inProps, forwardedRef) {
    const props = useThemeProps({ props: inProps, name: 'MuiProSplitter' });
    const {
      layout = 'horizontal',
      orientation,
      lazy = false,
      draggerIcon,
      collapsibleIcon,
      onResizeStart,
      onResize,
      onResizeEnd,
      onCollapse,
      classNames,
      styles,
      dir,
      ariaLabel,
      'aria-label': ariaLabelProp,
      'aria-labelledby': ariaLabelledBy,
      'aria-describedby': ariaDescribedBy,
      children,
      id,
      className,
      style,
      sx,
      'data-testid': dataTestId,
    } = props;
    const theme = useTheme();
    const resolvedLayout: SplitterLayout = orientation ?? layout;
    const isHorizontal = resolvedLayout === 'horizontal';
    const isRtl = (dir ?? theme.direction) === 'rtl';

    const containerRef = useRef<HTMLDivElement | null>(null);
    const handleContainerRef = useCallback(
      (node: HTMLDivElement | null) => {
        containerRef.current = node;
        if (typeof forwardedRef === 'function') {
          forwardedRef(node);
        } else if (forwardedRef) {
          forwardedRef.current = node;
        }
      },
      [forwardedRef],
    );
  const [containerSize, setContainerSize] = useState<number>(0);

  // Extract panel elements, normalized metadata, and structural signatures in a single pass
  const { panels, panelMetas, panelCount, structureKey, panelKeysSignature } =
    useMemo(() => {
      const elements = collectPanelElements(children);
      const nextPanels: ExtractedPanel[] = [];
      const nextMetas: NormalizedPanelMeta[] = [];
      const structParts: string[] = [];
      const keyParts: string[] = [];

      for (let index = 0; index < elements.length; index += 1) {
        const element = elements[index];
        const isSplitterPanel = element.type === SplitterPanel;
        const p = element.props;
        const key = element.key !== null ? String(element.key) : `panel-${index}`;
        const collapsible = normalizeCollapsible(p.collapsible);
        const meta: NormalizedPanelMeta = {
          key,
          defaultSize: p.defaultSize,
          size: p.size,
          min: p.min,
          max: p.max,
          resizable: p.resizable !== false,
          collapsible,
        };
        nextPanels.push({ element, isSplitterPanel, meta });
        nextMetas.push(meta);
        keyParts.push(key);
        structParts.push(
          `${key}:${String(meta.size ?? '')}:${String(meta.min ?? '')}:${String(meta.max ?? '')}:${collapsible.start ? 1 : 0}:${collapsible.end ? 1 : 0}`,
        );
      }

      return {
        panels: nextPanels,
        panelMetas: nextMetas,
        panelCount: nextMetas.length,
        structureKey: structParts.join('|'),
        panelKeysSignature: keyParts.join('|'),
      };
    }, [children]);

  // Store user-adjusted percentages so container resize preserves proportions
  const percentagesRef = useRef<number[] | null>(null);
  const prevPanelKeysRef = useRef<string>('');
  const [sizes, setSizes] = useState<number[]>([]);
  const sizesRef = useRef<number[]>([]);

  const dragStartSizesRef = useRef<number[]>([]);
  const lastEmittedDragSizesRef = useRef<number[] | null>(null);
  const collapseCacheRef = useRef<Record<number, number>>({});
  const [isAnyDragging, setIsAnyDragging] = useState(false);

  // Keep latest panelMetas, sizes, & event callbacks in refs via layout effect (pure render)
  const panelMetasRef = useRef<NormalizedPanelMeta[]>(panelMetas);
  const eventCallbacksRef = useRef({
    onResizeStart,
    onResize,
    onResizeEnd,
    onCollapse,
  });

  useIsomorphicLayoutEffect(() => {
    sizesRef.current = sizes;
    panelMetasRef.current = panelMetas;
    eventCallbacksRef.current = {
      onResizeStart,
      onResize,
      onResizeEnd,
      onCollapse,
    };
  }, [sizes, panelMetas, onResizeStart, onResize, onResizeEnd, onCollapse]);

  // Measure container size via ResizeObserver
  useIsomorphicLayoutEffect(() => {
    const node = containerRef.current;
    if (!node) return undefined;

    const measure = () => {
      const rect = node.getBoundingClientRect();
      const next = isHorizontal ? rect.width : rect.height;
      setContainerSize((prev) => (Math.abs(prev - next) > 0.25 ? next : prev));
    };

    measure();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }

    const observer = new ResizeObserver(() => {
      measure();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [isHorizontal]);

  // Synchronously resolve pixel sizes before paint whenever containerSize or structural props change
  useIsomorphicLayoutEffect(() => {
    const latestMetas = panelMetasRef.current;
    if (panelCount === 0) {
      prevPanelKeysRef.current = '';
      percentagesRef.current = null;
      collapseCacheRef.current = {};
      setSizes((prev) => (prev.length === 0 ? prev : []));
      return;
    }
    if (containerSize <= 0) {
      return;
    }

    if (prevPanelKeysRef.current !== panelKeysSignature) {
      // Panel list added/removed -> reset cached percentages and collapse memory
      prevPanelKeysRef.current = panelKeysSignature;
      percentagesRef.current = null;
      collapseCacheRef.current = {};
    }

    const resolved = resolvePanelSizes(
      containerSize,
      latestMetas,
      percentagesRef.current,
    );
    percentagesRef.current = sizesToPercentages(resolved, containerSize);
    setSizes((prev) => (areSizesClose(prev, resolved, 0.05) ? prev : resolved));
  }, [containerSize, panelCount, panelKeysSignature, structureKey]);

  const applySizes = useCallback(
    (nextSizes: number[], notifyResize: boolean) => {
      const latestMetas = panelMetasRef.current;
      const currentSizes = sizesRef.current;
      const touchesControlledPanel = latestMetas.some(
        (meta, idx) =>
          meta.size !== undefined &&
          Math.abs((nextSizes[idx] ?? 0) - (currentSizes[idx] ?? 0)) > 0.05,
      );

      if (!touchesControlledPanel && !areSizesClose(currentSizes, nextSizes, 0.05)) {
        sizesRef.current = nextSizes;
        percentagesRef.current = sizesToPercentages(nextSizes, containerSize);
        setSizes(nextSizes);
      }
      if (notifyResize) {
        eventCallbacksRef.current.onResize?.(nextSizes);
      }
    },
    [containerSize],
  );

  const handleDragStart = useCallback((_barIndex: number) => {
    const snapshot = [...sizesRef.current];
    dragStartSizesRef.current = snapshot;
    lastEmittedDragSizesRef.current = snapshot;
    setIsAnyDragging(true);
    eventCallbacksRef.current.onResizeStart?.(snapshot);
  }, []);

  const handleDragMove = useCallback(
    (barIndex: number, rawVisualDelta: number): number => {
      const result = computeDragSizes(
        dragStartSizesRef.current,
        barIndex,
        rawVisualDelta,
        panelMetasRef.current,
        containerSize,
        resolvedLayout,
        isRtl,
      );
      if (!lazy) {
        if (
          !lastEmittedDragSizesRef.current ||
          !areSizesClose(lastEmittedDragSizesRef.current, result.sizes, 0.01)
        ) {
          lastEmittedDragSizesRef.current = result.sizes;
          applySizes(result.sizes, true);
        }
      }
      return result.clampedVisualDelta;
    },
    [applySizes, containerSize, isRtl, lazy, resolvedLayout],
  );

  const handleDragEnd = useCallback(
    (barIndex: number, rawVisualDelta: number, cancelled = false) => {
      setIsAnyDragging(false);
      lastEmittedDragSizesRef.current = null;
      if (dragStartSizesRef.current.length !== panelMetasRef.current.length) {
        return;
      }
      if (cancelled) {
        const reverted = [...dragStartSizesRef.current];
        if (!lazy && !areSizesClose(sizesRef.current, reverted, 0.01)) {
          applySizes(reverted, true);
        }
        eventCallbacksRef.current.onResizeEnd?.(reverted);
        return;
      }
      const result = computeDragSizes(
        dragStartSizesRef.current,
        barIndex,
        rawVisualDelta,
        panelMetasRef.current,
        containerSize,
        resolvedLayout,
        isRtl,
      );
      // Clear stale collapse cache for any panel manually dragged back open
      result.sizes.forEach((sz, idx) => {
        if (!isPanelCollapsed(sz) && collapseCacheRef.current[idx] !== undefined) {
          delete collapseCacheRef.current[idx];
        }
      });
      if (lazy) {
        if (!areSizesClose(dragStartSizesRef.current, result.sizes, 0.01)) {
          applySizes(result.sizes, true);
        }
      } else {
        applySizes(result.sizes, false);
      }
      eventCallbacksRef.current.onResizeEnd?.(result.sizes);
    },
    [applySizes, containerSize, isRtl, lazy, resolvedLayout],
  );

  const handleCollapseClick = useCallback(
    (barIndex: number, direction: 'start' | 'end') => {
      const current = sizesRef.current;
      const latestMetas = panelMetasRef.current;
      if (current.length !== latestMetas.length) return;

      const result = computeCollapseSizes(
        current,
        barIndex,
        direction,
        latestMetas,
        containerSize,
        collapseCacheRef.current,
      );
      if (areSizesClose(current, result.sizes, 0.01)) return;
      collapseCacheRef.current = result.nextCache;
      applySizes(result.sizes, true);
      eventCallbacksRef.current.onCollapse?.(result.collapsed, result.sizes);
    },
    [applySizes, containerSize],
  );

  const handleKeyboardStep = useCallback(
    (barIndex: number, visualDelta: number) => {
      const current = sizesRef.current;
      const latestMetas = panelMetasRef.current;
      if (current.length !== latestMetas.length) return;
      const result = computeDragSizes(
        current,
        barIndex,
        visualDelta,
        latestMetas,
        containerSize,
        resolvedLayout,
        isRtl,
      );
      if (Math.abs(result.clampedVisualDelta) <= 0.01) return;
      eventCallbacksRef.current.onResizeStart?.([...current]);
      result.sizes.forEach((sz, idx) => {
        if (!isPanelCollapsed(sz) && collapseCacheRef.current[idx] !== undefined) {
          delete collapseCacheRef.current[idx];
        }
      });
      applySizes(result.sizes, true);
      eventCallbacksRef.current.onResizeEnd?.(result.sizes);
    },
    [applySizes, containerSize, isRtl, resolvedLayout],
  );

  const hasMeasured = containerSize > 0 && sizes.length === panelCount;
  const panelBounds = useMemo(
    () => getPanelBounds(panelMetas, containerSize),
    [panelMetas, containerSize],
  );

  const rootStyle =
    styles?.root || style ? { ...styles?.root, ...style } : undefined;
  const rootOwnerState = useMemo(
    () => ({ layout: resolvedLayout }),
    [resolvedLayout],
  );

  return (
    <SplitterRoot
      ref={handleContainerRef}
      id={id}
      dir={dir}
      role="group"
      aria-label={ariaLabelProp ?? ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
      data-testid={dataTestId}
      data-splitter-layout={resolvedLayout}
      className={[
        splitterClasses.root,
        resolvedLayout === 'horizontal'
          ? splitterClasses.horizontal
          : splitterClasses.vertical,
        'MuiSplitter-root',
        `MuiSplitter-${resolvedLayout}`,
        className,
        classNames?.root,
      ]
        .filter(Boolean)
        .join(' ')}
      style={rootStyle}
      ownerState={rootOwnerState}
      sx={sx}
    >
      {panels.map((panel, index) => {
        const panelSize = hasMeasured ? sizes[index] : undefined;
        const collapsed = hasMeasured && isPanelCollapsed(panelSize ?? 0);
        const panelProps = panel.element.props;
        const ownClassName = panel.isSplitterPanel ? panelProps.className : undefined;
        const ownStyle = panel.isSplitterPanel ? panelProps.style : undefined;
        const ownSx = panel.isSplitterPanel ? panelProps.sx : undefined;
        const ownTestId = panel.isSplitterPanel ? panelProps['data-testid'] : undefined;

        const barCaps =
          index < panelCount - 1
            ? getSplitBarCapabilities(index, panelMetas, sizes)
            : null;
        const nextCollapsed =
          index < panelCount - 1 &&
          hasMeasured &&
          isPanelCollapsed(sizes[index + 1] ?? 0);

        let valueMinPct = 0;
        let valueMaxPct = 100;
        if (barCaps && containerSize > 0) {
          const beforeBound = panelBounds[index];
          const afterBound = panelBounds[index + 1];
          const pairTotal = (sizes[index] ?? 0) + (sizes[index + 1] ?? 0);
          const minPx = panel.meta.collapsible.start
            ? 0
            : Math.max(beforeBound.min, pairTotal - afterBound.max);
          const maxPx = Math.min(
            beforeBound.max,
            Math.max(minPx, pairTotal - afterBound.min),
          );
          valueMinPct = Math.min(
            100,
            Math.max(0, Math.round((minPx / containerSize) * 100)),
          );
          valueMaxPct = Math.min(
            100,
            Math.max(valueMinPct, Math.round((maxPx / containerSize) * 100)),
          );
        }

        return (
          <React.Fragment key={panel.meta.key}>
            <SplitterPanelSlot
              data-splitter-panel={index}
              data-collapsed={collapsed ? 'true' : 'false'}
              data-dragging={isAnyDragging ? 'true' : 'false'}
              data-testid={ownTestId}
              className={[
                splitterClasses.panel,
                'MuiSplitter-panel',
                collapsed ? 'MuiSplitter-panel-hidden' : '',
                classNames?.panel,
                ownClassName,
              ]
                .filter(Boolean)
                .join(' ')}
              style={{
                ...styles?.panel,
                ...ownStyle,
                ...(hasMeasured
                  ? {
                      flexBasis: `${panelSize}px`,
                      flexGrow: 0,
                      flexShrink: 0,
                    }
                  : {
                      flexBasis:
                        panel.meta.size !== undefined
                          ? typeof panel.meta.size === 'number'
                            ? `${panel.meta.size}px`
                            : panel.meta.size
                          : panel.meta.defaultSize !== undefined
                            ? typeof panel.meta.defaultSize === 'number'
                              ? `${panel.meta.defaultSize}px`
                              : panel.meta.defaultSize
                            : '0%',
                      flexGrow:
                        panel.meta.size === undefined &&
                        panel.meta.defaultSize === undefined
                          ? 1
                          : 0,
                      flexShrink: 1,
                    }),
              }}
              sx={ownSx}
            >
              {panel.isSplitterPanel ? panelProps.children : panel.element}
            </SplitterPanelSlot>

            {barCaps ? (
              <SplitBar
                index={index}
                layout={resolvedLayout}
                isRtl={isRtl}
                lazy={lazy}
                containerSize={containerSize}
                beforeSize={sizes[index] ?? 0}
                afterSize={sizes[index + 1] ?? 0}
                valueMinPct={valueMinPct}
                valueMaxPct={valueMaxPct}
                beforeCollapsed={collapsed}
                afterCollapsed={nextCollapsed}
                capabilities={barCaps}
                draggerIcon={draggerIcon}
                collapsibleIcon={collapsibleIcon}
                classNames={classNames}
                styles={styles}
                onDragStart={handleDragStart}
                onDragMove={handleDragMove}
                onDragEnd={handleDragEnd}
                onCollapseClick={handleCollapseClick}
                onKeyboardStep={handleKeyboardStep}
              />
            ) : null}
          </React.Fragment>
        );
      })}
    </SplitterRoot>
  );
  },
);

SplitterInner.displayName = 'Splitter';

export const Splitter: SplitterComponent = Object.assign(SplitterInner, {
  Panel: SplitterPanel,
});
