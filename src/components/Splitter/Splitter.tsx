import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Box } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import type {
  NormalizedPanelMeta,
  SplitterLayout,
  SplitterPanelProps,
  SplitterProps,
} from './types';
import {
  computeCollapseSizes,
  computeDragSizes,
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

interface SplitterComponent extends React.FC<SplitterProps> {
  Panel: typeof SplitterPanel;
}

const SplitterInner: React.FC<SplitterProps> = ({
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
  children,
  className,
  style,
  sx,
  'data-testid': dataTestId,
}) => {
  const theme = useTheme();
  const resolvedLayout: SplitterLayout = orientation ?? layout;
  const isHorizontal = resolvedLayout === 'horizontal';
  const isRtl = (dir ?? theme.direction) === 'rtl';

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerSize, setContainerSize] = useState<number>(0);

  // Extract panel elements and normalized metadata
  const panels: ExtractedPanel[] = useMemo(() => {
    const elements = collectPanelElements(children);
    return elements.map((element, index) => {
      const p = element.props;
      return {
        element,
        meta: {
          key: element.key !== null ? String(element.key) : `panel-${index}`,
          defaultSize: p.defaultSize,
          size: p.size,
          min: p.min,
          max: p.max,
          resizable: p.resizable !== false,
          collapsible: normalizeCollapsible(p.collapsible),
        },
      };
    });
  }, [children]);

  const panelMetas = useMemo(() => panels.map((p) => p.meta), [panels]);
  const panelCount = panelMetas.length;

  // Track whether any panel is controlled by `size` prop
  const hasControlledSize = useMemo(
    () => panelMetas.some((m) => m.size !== undefined),
    [panelMetas],
  );

  // Stable signature for controlled sizes & panel keys so we re-resolve when props change
  const structureKey = useMemo(
    () =>
      panelMetas
        .map(
          (m) =>
            `${m.key}:${String(m.size ?? '')}:${String(m.min ?? '')}:${String(m.max ?? '')}`,
        )
        .join('|'),
    [panelMetas],
  );

  // Store user-adjusted percentages so container resize preserves proportions
  const percentagesRef = useRef<number[] | null>(null);
  const prevPanelKeysRef = useRef<string>('');
  const [sizes, setSizes] = useState<number[]>([]);
  const sizesRef = useRef<number[]>([]);
  sizesRef.current = sizes;

  const dragStartSizesRef = useRef<number[]>([]);
  const collapseCacheRef = useRef<Record<number, number>>({});
  const [isAnyDragging, setIsAnyDragging] = useState(false);

  // Keep latest panelMetas in a ref so the layout-resolution effect only fires when
  // containerSize or structural/size props actually change (not on every parent re-render).
  const panelMetasRef = useRef<NormalizedPanelMeta[]>(panelMetas);
  panelMetasRef.current = panelMetas;

  const panelKeysSignature = useMemo(
    () => panelMetas.map((m) => m.key).join('|'),
    [panelMetas],
  );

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
    if (containerSize <= 0 || panelCount === 0) {
      if (panelCount === 0) {
        setSizes((prev) => (prev.length === 0 ? prev : []));
      }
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
    setSizes((prev) => {
      if (
        prev.length === resolved.length &&
        prev.every((val, idx) => Math.abs(val - resolved[idx]) <= 0.05)
      ) {
        return prev;
      }
      return resolved;
    });
  }, [containerSize, panelCount, panelKeysSignature, structureKey]);

  const applySizes = useCallback(
    (nextSizes: number[], notifyResize: boolean) => {
      if (!hasControlledSize) {
        sizesRef.current = nextSizes;
        percentagesRef.current = sizesToPercentages(nextSizes, containerSize);
        setSizes(nextSizes);
      }
      if (notifyResize) {
        onResize?.(nextSizes);
      }
    },
    [containerSize, hasControlledSize, onResize],
  );

  const handleDragStart = useCallback(
    (_barIndex: number) => {
      const snapshot = [...sizesRef.current];
      dragStartSizesRef.current = snapshot;
      setIsAnyDragging(true);
      onResizeStart?.(snapshot);
    },
    [onResizeStart],
  );

  const handleDragMove = useCallback(
    (barIndex: number, rawVisualDelta: number): number => {
      const result = computeDragSizes(
        dragStartSizesRef.current,
        barIndex,
        rawVisualDelta,
        panelMetas,
        containerSize,
        resolvedLayout,
        isRtl,
      );
      if (!lazy) {
        applySizes(result.sizes, true);
      }
      return result.clampedVisualDelta;
    },
    [applySizes, containerSize, isRtl, lazy, panelMetas, resolvedLayout],
  );

  const handleDragEnd = useCallback(
    (barIndex: number, rawVisualDelta: number, cancelled = false) => {
      setIsAnyDragging(false);
      if (dragStartSizesRef.current.length !== panelMetasRef.current.length) {
        return;
      }
      if (cancelled) {
        const reverted = [...dragStartSizesRef.current];
        if (!lazy) {
          applySizes(reverted, true);
        }
        onResizeEnd?.(reverted);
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
        applySizes(result.sizes, true);
      } else if (!hasControlledSize) {
        sizesRef.current = result.sizes;
        percentagesRef.current = sizesToPercentages(result.sizes, containerSize);
        setSizes(result.sizes);
      }
      onResizeEnd?.(result.sizes);
    },
    [
      applySizes,
      containerSize,
      hasControlledSize,
      isRtl,
      lazy,
      onResizeEnd,
      resolvedLayout,
    ],
  );

  const handleCollapseClick = useCallback(
    (barIndex: number, direction: 'start' | 'end') => {
      const current = sizesRef.current;
      if (current.length !== panelCount) return;

      const result = computeCollapseSizes(
        current,
        barIndex,
        direction,
        panelMetas,
        containerSize,
        collapseCacheRef.current,
      );
      collapseCacheRef.current = result.nextCache;
      applySizes(result.sizes, true);
      onCollapse?.(result.collapsed, result.sizes);
    },
    [applySizes, containerSize, onCollapse, panelCount, panelMetas],
  );

  const handleKeyboardStep = useCallback(
    (barIndex: number, visualDelta: number) => {
      const current = sizesRef.current;
      if (current.length !== panelCount) return;
      onResizeStart?.([...current]);
      const result = computeDragSizes(
        current,
        barIndex,
        visualDelta,
        panelMetas,
        containerSize,
        resolvedLayout,
        isRtl,
      );
      applySizes(result.sizes, true);
      onResizeEnd?.(result.sizes);
    },
    [
      applySizes,
      containerSize,
      isRtl,
      onResizeEnd,
      onResizeStart,
      panelCount,
      panelMetas,
      resolvedLayout,
    ],
  );

  const hasMeasured = containerSize > 0 && sizes.length === panelCount;

  return (
    <Box
      ref={containerRef}
      dir={dir}
      role="group"
      aria-label={ariaLabel}
      data-testid={dataTestId}
      data-splitter-layout={resolvedLayout}
      className={[
        'MuiSplitter-root',
        `MuiSplitter-${resolvedLayout}`,
        className,
        classNames?.root,
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ ...styles?.root, ...style }}
      sx={[
        {
          display: 'flex',
          flexDirection: isHorizontal ? 'row' : 'column',
          alignItems: 'stretch',
          width: '100%',
          height: '100%',
          minWidth: 0,
          minHeight: 0,
          position: 'relative',
          boxSizing: 'border-box',
        },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
    >
      {panels.map((panel, index) => {
        const panelSize = hasMeasured ? sizes[index] : undefined;
        const collapsed = hasMeasured && isPanelCollapsed(panelSize ?? 0);
        const panelProps = panel.element.props;

        const barCaps =
          index < panelCount - 1
            ? getSplitBarCapabilities(index, panelMetas, sizes)
            : null;
        const nextCollapsed =
          index < panelCount - 1 &&
          hasMeasured &&
          isPanelCollapsed(sizes[index + 1] ?? 0);

        return (
          <React.Fragment key={panel.meta.key}>
            <Box
              data-splitter-panel={index}
              data-collapsed={collapsed ? 'true' : 'false'}
              data-testid={panelProps['data-testid']}
              className={[
                'MuiSplitter-panel',
                collapsed ? 'MuiSplitter-panel-hidden' : '',
                classNames?.panel,
                panelProps.className,
              ]
                .filter(Boolean)
                .join(' ')}
              style={{
                ...styles?.panel,
                ...panelProps.style,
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
              sx={[
                {
                  position: 'relative',
                  minWidth: 0,
                  minHeight: 0,
                  overflow: collapsed ? 'hidden' : 'auto',
                  boxSizing: 'border-box',
                  ...(isAnyDragging ? { pointerEvents: 'none' } : null),
                  ...(collapsed ? { visibility: 'hidden' } : null),
                },
                ...(Array.isArray(panelProps.sx)
                  ? panelProps.sx
                  : panelProps.sx
                    ? [panelProps.sx]
                    : []),
              ]}
            >
              {panelProps.children}
            </Box>

            {barCaps && (
              <SplitBar
                index={index}
                layout={resolvedLayout}
                isRtl={isRtl}
                lazy={lazy}
                containerSize={containerSize}
                beforeSize={sizes[index] ?? 0}
                afterSize={sizes[index + 1] ?? 0}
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
            )}
          </React.Fragment>
        );
      })}
    </Box>
  );
};

SplitterInner.displayName = 'Splitter';

export const Splitter = Object.assign(SplitterInner, {
  Panel: SplitterPanel,
}) as SplitterComponent;
