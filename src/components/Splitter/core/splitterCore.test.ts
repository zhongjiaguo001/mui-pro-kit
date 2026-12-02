import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import {
  computeCollapseSizes,
  computeDragSizes,
  computeKeyboardStepDelta,
  getPanelBounds,
  getSplitBarCapabilities,
  isPanelCollapsed,
  normalizeCollapsible,
  parseSizeValue,
  resolvePanelSizes,
  sizesToPercentages,
} from './splitterCore';
import { Splitter } from '../Splitter';
import type { NormalizedPanelMeta } from '../types';

function makePanel(
  key: string,
  overrides: Partial<NormalizedPanelMeta> = {},
): NormalizedPanelMeta {
  return {
    key,
    resizable: true,
    collapsible: normalizeCollapsible(false),
    ...overrides,
  };
}

test('parseSizeValue handles px numbers, px strings, percentages, and invalid/extreme inputs', () => {
  assert.equal(parseSizeValue(240, 1000), 240);
  assert.equal(parseSizeValue('240px', 1000), 240);
  assert.equal(parseSizeValue('30%', 1000), 300);
  assert.equal(parseSizeValue('0%', 1000), 0);
  assert.equal(parseSizeValue(-20, 1000), 0);
  assert.equal(parseSizeValue(Number.NaN, 1000), null);
  assert.equal(parseSizeValue(Number.POSITIVE_INFINITY, 1000), null);
  assert.equal(parseSizeValue('50%', Number.NaN), 0);
  assert.equal(parseSizeValue(undefined, 1000), null);
  assert.equal(parseSizeValue('', 1000), null);
  assert.equal(parseSizeValue('invalid', 1000), null);
  assert.equal(parseSizeValue('12abc', 1000), null);
  assert.equal(parseSizeValue('20rem', 1000), null);
  assert.equal(parseSizeValue('50%px', 1000), null);
});

test('resolvePanelSizes handles empty, single-panel, zero, negative, and NaN container sizes safely', () => {
  assert.deepEqual(resolvePanelSizes(1000, []), []);
  assert.deepEqual(resolvePanelSizes(800, [makePanel('only')]), [800]);
  assert.deepEqual(resolvePanelSizes(0, [makePanel('a'), makePanel('b')]), [0, 0]);
  assert.deepEqual(resolvePanelSizes(-100, [makePanel('a'), makePanel('b')]), [0, 0]);
  assert.deepEqual(resolvePanelSizes(Number.NaN, [makePanel('a'), makePanel('b')]), [0, 0]);
});

test('resolvePanelSizes distributes equal space for unspecified panels and respects defaultSize', () => {
  const equalPanels = [makePanel('a'), makePanel('b')];
  assert.deepEqual(resolvePanelSizes(800, equalPanels), [400, 400]);

  const mixedPanels = [
    makePanel('a', { defaultSize: '25%' }),
    makePanel('b'),
    makePanel('c', { defaultSize: 200 }),
  ];
  assert.deepEqual(resolvePanelSizes(1000, mixedPanels), [250, 550, 200]);
});

test('resolvePanelSizes enforces min and max bounds (including inverted min > max)', () => {
  const panels = [
    makePanel('a', { min: 300, max: 500 }),
    makePanel('b', { defaultSize: 900 }),
  ];
  const sizes = resolvePanelSizes(1000, panels);
  assert.equal(Math.round(sizes[0]), 300);
  assert.equal(Math.round(sizes[1]), 700);

  // Inverted min > max clamps max up to min without NaN
  const bounds = getPanelBounds([makePanel('x', { min: 400, max: 200 })], 1000);
  assert.deepEqual(bounds, [{ min: 400, max: 400 }]);
});

test('resolvePanelSizes handles controlled size, partial controlled size, and collapsed controlled size=0', () => {
  const partialControlled = [
    makePanel('a', { size: 250, min: 100 }),
    makePanel('b'),
  ];
  assert.deepEqual(resolvePanelSizes(1000, partialControlled), [250, 750]);

  // Controlled size=0 on a collapsible panel must stay collapsed even when min > 0
  const collapsedControlled = [
    makePanel('a', {
      size: 0,
      min: 150,
      collapsible: normalizeCollapsible({ start: true }),
    }),
    makePanel('b', { size: 1000 }),
  ];
  assert.deepEqual(resolvePanelSizes(1000, collapsedControlled), [0, 1000]);
});

test('resolvePanelSizes preserves user-dragged proportions across container resizes', () => {
  const panels = [makePanel('a', { min: 100 }), makePanel('b', { min: 100 })];
  const pcts = sizesToPercentages([300, 700], 1000);
  const resized = resolvePanelSizes(500, panels, pcts);
  assert.equal(Math.round(resized[0]), 150);
  assert.equal(Math.round(resized[1]), 350);
});

test('computeDragSizes clamps strictly to min and max and guards invalid inputs', () => {
  const panels = [
    makePanel('a', { min: 150, max: 600 }),
    makePanel('b', { min: 200, max: 700 }),
  ];
  // Drag right by 500px from [400, 600] -> capped by panel A max (600)
  const right = computeDragSizes([400, 600], 0, 500, panels, 1000, 'horizontal');
  assert.deepEqual(right.sizes, [600, 400]);
  assert.equal(right.clampedVisualDelta, 200);

  // Drag left by 500px from [400, 600] -> capped by panel B max (700) -> A=300, B=700
  const left = computeDragSizes([400, 600], 0, -500, panels, 1000, 'horizontal');
  assert.deepEqual(left.sizes, [300, 700]);
  assert.equal(left.clampedVisualDelta, -100);

  // NaN delta or mismatched startSizes safely returns unchanged
  const badDelta = computeDragSizes([400, 600], 0, Number.NaN, panels, 1000, 'horizontal');
  assert.deepEqual(badDelta.sizes, [400, 600]);
  assert.equal(badDelta.clampedVisualDelta, 0);

  const badLen = computeDragSizes([400], 0, 100, panels, 1000, 'horizontal');
  assert.deepEqual(badLen.sizes, [400]);
  assert.equal(badLen.clampedVisualDelta, 0);
});

test('computeDragSizes inverts horizontal delta in RTL mode and ignores RTL in vertical mode', () => {
  const panels = [makePanel('a'), makePanel('b')];
  const rtlH = computeDragSizes([400, 600], 0, -100, panels, 1000, 'horizontal', true);
  assert.deepEqual(rtlH.sizes, [500, 500]);
  assert.equal(rtlH.clampedVisualDelta, -100);

  const rtlV = computeDragSizes([400, 600], 0, 100, panels, 1000, 'vertical', true);
  assert.deepEqual(rtlV.sizes, [500, 500]);
  assert.equal(rtlV.clampedVisualDelta, 100);
});

test('computeDragSizes refuses resize when either adjacent panel has resizable=false', () => {
  const panels = [
    makePanel('a', { resizable: false }),
    makePanel('b', { resizable: true }),
  ];
  const res = computeDragSizes([300, 700], 0, 120, panels, 1000, 'horizontal');
  assert.deepEqual(res.sizes, [300, 700]);
  assert.equal(res.clampedVisualDelta, 0);
});

test('computeDragSizes smoothly expands a collapsed panel when dragged open', () => {
  const panels = [
    makePanel('a', { min: 150, collapsible: normalizeCollapsible({ start: true }) }),
    makePanel('b', { min: 200 }),
  ];
  const res = computeDragSizes([0, 1000], 0, 80, panels, 1000, 'horizontal');
  assert.deepEqual(res.sizes, [80, 920]);
  assert.equal(isPanelCollapsed(res.sizes[0]), false);
});

test('collapse and expand preserve cached panel size, handle initial size=0, and spill past neighbor max', () => {
  const panels = [
    makePanel('left', { collapsible: normalizeCollapsible({ start: true }) }),
    makePanel('center', { collapsible: normalizeCollapsible(true), max: 600 }),
    makePanel('right', { collapsible: normalizeCollapsible({ end: true }) }),
  ];

  // Collapse left (240px) when center (520px) has max 600px -> center takes 80px to hit 600, right takes remaining 160px
  const c1 = computeCollapseSizes([240, 520, 240], 0, 'start', panels, 1000, {});
  assert.deepEqual(c1.sizes, [0, 600, 400]);
  assert.deepEqual(c1.collapsed, [true, false, false]);
  assert.equal(c1.nextCache[0], 240);

  // Bar 0 capabilities now expose 'expand' on end button for panel 0
  const capsAfterCollapse = getSplitBarCapabilities(0, panels, c1.sizes);
  assert.equal(capsAfterCollapse.endAction, 'expand');
  assert.equal(capsAfterCollapse.endTargetIndex, 0);
  assert.equal(capsAfterCollapse.startAction, null);

  // Restore left panel via bar 0 end button -> restores exact cached 240px
  const e1 = computeCollapseSizes(c1.sizes, 0, 'end', panels, 1000, c1.nextCache);
  assert.equal(e1.sizes[0], 240);
  assert.equal(e1.sizes.reduce((a, b) => a + b, 0), 1000);
  assert.deepEqual(e1.collapsed, [false, false, false]);

  // Expand a panel that started collapsed (defaultSize: 0, no cache) falls back to min or equal share
  const initCollapsedPanels = [
    makePanel('p0', { defaultSize: 0, min: 180, collapsible: normalizeCollapsible({ start: true }) }),
    makePanel('p1', { min: 200 }),
  ];
  const expanded = computeCollapseSizes([0, 1000], 0, 'end', initCollapsedPanels, 1000, {});
  assert.deepEqual(expanded.sizes, [180, 820]);

  // Guard mismatched sizes length and invalid containerSize
  const badLen = computeCollapseSizes([500], 0, 'start', initCollapsedPanels, 1000, {});
  assert.deepEqual(badLen.sizes, [500]);
  const zeroContainer = computeCollapseSizes([0, 0], 0, 'end', initCollapsedPanels, 0, {});
  assert.deepEqual(zeroContainer.sizes, [0, 0]);
  const nanContainer = computeCollapseSizes([0, 1000], 0, 'end', initCollapsedPanels, Number.NaN, {});
  assert.deepEqual(nanContainer.sizes, [0, 1000]);

  // Unmeasured / SSR getSplitBarCapabilities does not mark non-zero panels as collapsed
  const unmeasuredCaps = getSplitBarCapabilities(0, panels, []);
  assert.equal(unmeasuredCaps.startAction, 'collapse');
  assert.equal(unmeasuredCaps.endAction, 'collapse');
  const preCollapsedCaps = getSplitBarCapabilities(0, initCollapsedPanels, []);
  assert.equal(preCollapsedCaps.endAction, 'expand');
});

test('computeKeyboardStepDelta maps arrow keys, shift modifier, Home, and End', () => {
  assert.equal(computeKeyboardStepDelta('ArrowRight', false, 'horizontal', 800), 16);
  assert.equal(computeKeyboardStepDelta('ArrowLeft', true, 'horizontal', 800), -64);
  assert.equal(computeKeyboardStepDelta('ArrowUp', false, 'horizontal', 800), null);
  assert.equal(computeKeyboardStepDelta('ArrowDown', false, 'vertical', 600), 16);
  assert.equal(computeKeyboardStepDelta('Home', false, 'vertical', 600), -600);
  assert.equal(computeKeyboardStepDelta('End', false, 'vertical', 600), 600);
});

test('Splitter renders safely in SSR across empty, single, conditional, fragment, and nested panels', () => {
  const theme = createTheme();
  const render = (node: React.ReactElement) =>
    renderToStaticMarkup(React.createElement(ThemeProvider, { theme }, node));

  // Empty / null children
  const emptyHtml = render(React.createElement(Splitter, null, null, false));
  assert.match(emptyHtml, /MuiSplitter-root/);
  assert.doesNotMatch(emptyHtml, /MuiSplitter-bar/);

  // Single panel -> no separator bar
  const singleHtml = render(
    React.createElement(
      Splitter,
      null,
      React.createElement(Splitter.Panel, null, 'Solo'),
    ),
  );
  assert.match(singleHtml, /Solo/);
  assert.doesNotMatch(singleHtml, /role="separator"/);

  // Fragment + orientation alias + collapsible + custom ARIA
  const fragHtml = render(
    React.createElement(
      Splitter,
      { orientation: 'vertical', ariaLabel: 'Vertical Demo' },
      React.createElement(
        React.Fragment,
        null,
        React.createElement(Splitter.Panel, { defaultSize: '40%', collapsible: true }, 'Top'),
        React.createElement(Splitter.Panel, null, 'Bottom'),
      ),
    ),
  );
  assert.match(fragHtml, /MuiSplitter-vertical/);
  assert.match(fragHtml, /aria-label="Vertical Demo"/);
  assert.match(fragHtml, /aria-orientation="horizontal"/);
  assert.match(fragHtml, /data-splitter-collapse-action="collapse"/);
  assert.match(fragHtml, /Top/);
  assert.match(fragHtml, /Bottom/);
});
