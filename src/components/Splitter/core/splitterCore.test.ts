import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCollapseSizes,
  computeDragSizes,
  computeKeyboardStepDelta,
  getSplitBarCapabilities,
  normalizeCollapsible,
  parseSizeValue,
  resolvePanelSizes,
  sizesToPercentages,
} from './splitterCore';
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

test('parseSizeValue handles px numbers, px strings, percentages, and invalid inputs', () => {
  assert.equal(parseSizeValue(240, 1000), 240);
  assert.equal(parseSizeValue('240px', 1000), 240);
  assert.equal(parseSizeValue('30%', 1000), 300);
  assert.equal(parseSizeValue('0%', 1000), 0);
  assert.equal(parseSizeValue(-20, 1000), 0);
  assert.equal(parseSizeValue(undefined, 1000), null);
  assert.equal(parseSizeValue('invalid', 1000), null);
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

test('resolvePanelSizes enforces min and max bounds during initial distribution', () => {
  const panels = [
    makePanel('a', { min: 300, max: 500 }),
    makePanel('b', { defaultSize: 900 }),
  ];
  const sizes = resolvePanelSizes(1000, panels);
  assert.equal(Math.round(sizes[0]), 300);
  assert.equal(Math.round(sizes[1]), 700);
});

test('resolvePanelSizes preserves user-dragged proportions across container resizes', () => {
  const panels = [makePanel('a', { min: 100 }), makePanel('b', { min: 100 })];
  const pcts = sizesToPercentages([300, 700], 1000);
  const resized = resolvePanelSizes(500, panels, pcts);
  assert.equal(Math.round(resized[0]), 150);
  assert.equal(Math.round(resized[1]), 350);
});

test('computeDragSizes clamps strictly to min and max and computes exact lazy clampedVisualDelta', () => {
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
});

test('computeDragSizes inverts horizontal delta in RTL mode', () => {
  const panels = [makePanel('a'), makePanel('b')];
  const rtl = computeDragSizes([400, 600], 0, -100, panels, 1000, 'horizontal', true);
  assert.deepEqual(rtl.sizes, [500, 500]);
  assert.equal(rtl.clampedVisualDelta, -100);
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

test('collapse and expand preserve cached panel size in 2-panel and 3-panel splitters', () => {
  const panels = [
    makePanel('left', { collapsible: normalizeCollapsible({ start: true }) }),
    makePanel('center', { collapsible: normalizeCollapsible(true) }),
    makePanel('right', { collapsible: normalizeCollapsible({ end: true }) }),
  ];

  // Collapse left panel via bar 0 start button
  const c1 = computeCollapseSizes([240, 520, 240], 0, 'start', panels, 1000, {});
  assert.deepEqual(c1.sizes, [0, 760, 240]);
  assert.deepEqual(c1.collapsed, [true, false, false]);
  assert.equal(c1.nextCache[0], 240);

  // Bar 0 capabilities now expose 'expand' on end button for panel 0
  const capsAfterCollapse = getSplitBarCapabilities(0, panels, c1.sizes);
  assert.equal(capsAfterCollapse.endAction, 'expand');
  assert.equal(capsAfterCollapse.endTargetIndex, 0);
  assert.equal(capsAfterCollapse.startAction, null);

  // Restore left panel via bar 0 end button
  const e1 = computeCollapseSizes(c1.sizes, 0, 'end', panels, 1000, c1.nextCache);
  assert.deepEqual(e1.sizes, [240, 520, 240]);
  assert.deepEqual(e1.collapsed, [false, false, false]);

  // Collapse center panel toward start via bar 1 start button
  const c2 = computeCollapseSizes([240, 520, 240], 1, 'start', panels, 1000, {});
  assert.deepEqual(c2.sizes, [240, 0, 760]);
  assert.deepEqual(c2.collapsed, [false, true, false]);

  // Restore center panel via bar 1 end button
  const e2 = computeCollapseSizes(c2.sizes, 1, 'end', panels, 1000, c2.nextCache);
  assert.deepEqual(e2.sizes, [240, 520, 240]);
  assert.deepEqual(e2.collapsed, [false, false, false]);
});

test('computeKeyboardStepDelta maps arrow keys, shift modifier, Home, and End', () => {
  assert.equal(computeKeyboardStepDelta('ArrowRight', false, 'horizontal', 800), 16);
  assert.equal(computeKeyboardStepDelta('ArrowLeft', true, 'horizontal', 800), -64);
  assert.equal(computeKeyboardStepDelta('ArrowUp', false, 'horizontal', 800), null);
  assert.equal(computeKeyboardStepDelta('ArrowDown', false, 'vertical', 600), 16);
  assert.equal(computeKeyboardStepDelta('Home', false, 'vertical', 600), -600);
  assert.equal(computeKeyboardStepDelta('End', false, 'vertical', 600), 600);
});
