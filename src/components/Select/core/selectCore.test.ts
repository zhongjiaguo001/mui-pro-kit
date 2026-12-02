import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFlattenedOptions,
  computeVirtualRange,
  findNextEnabledRowIndex,
  formatExternalValue,
  isOptionDisabledByMaxCount,
  mapSelectPlacement,
  normalizeToLabeledValues,
  sliceVisibleTags,
  splitInputByTokenSeparators,
  truncateTagLabel,
} from './selectCore';
import type { SelectOptionData } from '../types';

test('normalizeToLabeledValues and formatExternalValue handle single, multiple, null, and labelInValue', () => {
  assert.deepEqual(normalizeToLabeledValues(undefined, false), []);
  assert.deepEqual(normalizeToLabeledValues(null, true), []);
  assert.deepEqual(normalizeToLabeledValues('shanghai', false), [{ value: 'shanghai' }]);
  assert.deepEqual(normalizeToLabeledValues(['a', 'b', 'a'], true), [
    { value: 'a' },
    { value: 'b' },
  ]);

  const labeled = normalizeToLabeledValues(
    { value: 'bj', label: '北京' },
    false,
  );
  assert.equal(formatExternalValue(labeled, false, false), 'bj');
  assert.deepEqual(formatExternalValue(labeled, false, true), {
    value: 'bj',
    label: '北京',
    key: 'bj',
  });
  assert.deepEqual(formatExternalValue(labeled, true, false), ['bj']);
});

test('buildFlattenedOptions supports flat, grouped, custom fieldNames, filtering, and filterSort', () => {
  const grouped: SelectOptionData[] = [
    {
      groupName: '华东区',
      items: [
        { code: 'sh', name: '上海' },
        { code: 'hz', name: '杭州' },
      ],
    },
    {
      groupName: '华北区',
      items: [{ code: 'bj', name: '北京', disabled: true }],
    },
  ];

  const all = buildFlattenedOptions({
    options: grouped,
    fieldNames: { value: 'code', label: 'name', options: 'items', groupLabel: 'groupName' },
    searchValue: '',
  });
  assert.equal(all.flattened.length, 5); // 2 groups + 3 options
  assert.equal(all.selectableCount, 3);
  assert.equal(all.optionMap.get('sh')?.label, '上海');

  // Filtering prunes empty groups
  const filtered = buildFlattenedOptions({
    options: grouped,
    fieldNames: { value: 'code', label: 'name', options: 'items', groupLabel: 'groupName' },
    searchValue: '杭州',
  });
  assert.equal(filtered.flattened.length, 2); // 1 group + 1 option
  assert.equal(filtered.flattened[0].type, 'group');
  assert.equal(filtered.flattened[1].value, 'hz');
  // Full optionMap still preserves non-matching items for selected tag label lookups
  assert.equal(filtered.optionMap.get('sh')?.label, '上海');

  // filterSort orders matched items
  const sorted = buildFlattenedOptions({
    options: [
      { value: 'c', label: 'Charlie' },
      { value: 'a', label: 'Alpha' },
      { value: 'b', label: 'Bravo' },
    ],
    searchValue: '',
    filterSort: (a, b) => String(a.label).localeCompare(String(b.label)),
  });
  assert.deepEqual(
    sorted.flattened.map((o) => o.value),
    ['a', 'b', 'c'],
  );
});

test('tags mode synthesizes typed option and splitInputByTokenSeparators splits cleanly', () => {
  const { flattened } = buildFlattenedOptions({
    options: [{ value: 'react', label: 'React' }],
    searchValue: 'MUI',
    mode: 'tags',
  });
  assert.equal(flattened[0].value, 'MUI');
  assert.equal(flattened[0].optionIndex, 0);

  const split = splitInputByTokenSeparators('React, MUI ; TypeScript,react-next', [',', ';']);
  assert.deepEqual(split.tokens, ['React', 'MUI', 'TypeScript']);
  assert.equal(split.remainder, 'react-next');
});

test('maxCount and maxTagCount / truncateTagLabel enforce limits deterministically', () => {
  assert.equal(isOptionDisabledByMaxCount(false, 3, 3), true);
  assert.equal(isOptionDisabledByMaxCount(true, 3, 3), false);
  assert.equal(isOptionDisabledByMaxCount(false, 2, 3), false);

  const selected = [
    { value: '1', label: 'Alpha' },
    { value: '2', label: 'Beta' },
    { value: '3', label: 'Gamma' },
  ];
  const sliced = sliceVisibleTags(selected, 2);
  assert.equal(sliced.visible.length, 2);
  assert.equal(sliced.omitted.length, 1);
  assert.equal(sliced.omitted[0].value, '3');

  assert.equal(truncateTagLabel('Enterprise Design System', 10), 'Enterprise...');
  assert.equal(truncateTagLabel('Short', 10), 'Short');
});

test('findNextEnabledRowIndex skips groups, disabled options, and maxCount-locked rows', () => {
  const { flattened } = buildFlattenedOptions({
    options: [
      {
        label: 'Group 1',
        options: [
          { value: 'a', label: 'A', disabled: true },
          { value: 'b', label: 'B' },
          { value: 'c', label: 'C' },
        ],
      },
    ],
    searchValue: '',
  });
  // Row 0 = group, Row 1 = disabled A, Row 2 = B, Row 3 = C
  assert.equal(findNextEnabledRowIndex(flattened, -1, 'first'), 2);
  assert.equal(findNextEnabledRowIndex(flattened, 2, 1), 3);
  assert.equal(findNextEnabledRowIndex(flattened, 3, 1), 2); // wraps past group & disabled A
  assert.equal(findNextEnabledRowIndex(flattened, 2, -1), 3);
  assert.equal(findNextEnabledRowIndex(flattened, -1, 'last'), 3);
});

test('computeVirtualRange windows 10,000 options efficiently', () => {
  const range = computeVirtualRange({
    totalCount: 10000,
    itemHeight: 34,
    viewportHeight: 256,
    scrollTop: 3400,
    overscan: 4,
  });
  assert.equal(range.totalHeight, 340000);
  assert.equal(range.startIndex, 96);
  assert.equal(range.endIndex, 112);
  assert.equal(range.topPadding, 96 * 34);
  assert.ok(range.bottomPadding > 0);
  assert.equal(
    range.topPadding + (range.endIndex - range.startIndex + 1) * 34 + range.bottomPadding,
    range.totalHeight,
  );
});

test('mapSelectPlacement converts AntD placement names to MUI Popper placements', () => {
  assert.equal(mapSelectPlacement('bottomLeft'), 'bottom-start');
  assert.equal(mapSelectPlacement('bottomRight'), 'bottom-end');
  assert.equal(mapSelectPlacement('topLeft'), 'top-start');
  assert.equal(mapSelectPlacement('topRight'), 'top-end');
});

test('extractOptionsFromChildren parses Select.Option and Select.OptGroup JSX trees', async () => {
  const React = await import('react');
  const { extractOptionsFromChildren, SelectOption, SelectOptGroup } = await import('../SelectOptions');

  const tree = [
    React.createElement(SelectOption, { key: '1', value: 'a' }, 'Option A'),
    React.createElement(
      SelectOptGroup,
      { key: 'g1', label: 'Group 1' },
      React.createElement(SelectOption, { key: '2', value: 'b', disabled: true }, 'Option B'),
    ),
  ];

  const extracted = extractOptionsFromChildren(tree);
  assert.equal(extracted.length, 2);
  assert.equal(extracted[0].value, 'a');
  assert.equal(extracted[0].label, 'Option A');
  assert.equal(extracted[1].label, 'Group 1');
  assert.equal(extracted[1].options?.length, 1);
  assert.equal(extracted[1].options?.[0].value, 'b');
  assert.equal(extracted[1].options?.[0].disabled, true);
});

test('Select renders cleanly via SSR renderToStaticMarkup in single and multiple modes', async () => {
  const React = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { ThemeProvider, createTheme } = await import('@mui/material/styles');
  const { Select } = await import('../Select');

  const theme = createTheme();
  const singleHtml = renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      { theme },
      React.createElement(Select, {
        defaultValue: 'shanghai',
        options: [
          { value: 'shanghai', label: '上海数据中心' },
          { value: 'beijing', label: '北京主集群' },
        ],
      }),
    ),
  );
  assert.ok(singleHtml.includes('上海数据中心'));
  assert.ok(singleHtml.includes('role="combobox"'));

  const multiHtml = renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      { theme },
      React.createElement(Select, {
        mode: 'multiple',
        maxCount: 3,
        defaultValue: ['React', 'MUI'],
        options: [
          { value: 'React', label: 'React' },
          { value: 'MUI', label: 'Material UI' },
        ],
      }),
    ),
  );
  assert.ok(multiHtml.includes('React'));
  assert.ok(multiHtml.includes('Material UI'));
  assert.ok(multiHtml.includes('2/3'));
});

