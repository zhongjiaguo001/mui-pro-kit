import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyTreeDrop,
  buildTreeIndex,
  calcDropPosition,
  calcRangeKeys,
  calcVirtualRange,
  collectSubtreeKeys,
  conductCheck,
  expandAncestorKeys,
  flattenVisibleTree,
  isDescendantOrSelf,
  searchTreeNodes,
  toggleCheckKey,
  updateTreeChildren,
} from './treeCore';
import type { TreeDataNode } from '../types';

const SAMPLE_TREE: TreeDataNode[] = [
  {
    key: '0-0',
    title: 'Platform Core',
    children: [
      {
        key: '0-0-0',
        title: 'Identity & Auth',
        children: [
          { key: '0-0-0-0', title: 'SSO Gateway' },
          { key: '0-0-0-1', title: 'RBAC Policies', disableCheckbox: true },
        ],
      },
      {
        key: '0-0-1',
        title: 'Audit Trail',
      },
    ],
  },
  {
    key: '0-1',
    title: 'Billing Engine',
    children: [
      { key: '0-1-0', title: 'Invoices' },
      { key: '0-1-1', title: 'Usage Metering' },
    ],
  },
];

test('buildTreeIndex handles dirty/null items, deduplicates keys, and supports custom fieldNames', () => {
  const dirtyData = [
    null,
    undefined,
    {
      id: 'dept-1',
      label: 'Engineering',
      items: [
        { id: 'team-a', label: 'Frontend' },
        { id: 'team-a', label: 'Duplicate Frontend' },
      ],
    },
  ] as unknown as TreeDataNode[];

  const index = buildTreeIndex(dirtyData, {
    key: 'id',
    title: 'label',
    children: 'items',
  });

  assert.deepEqual(index.rootKeys, ['dept-1']);
  assert.deepEqual(index.allKeys, ['dept-1', 'team-a']);
  assert.equal(index.keyEntities.get('team-a')?.parentKey, 'dept-1');
  assert.equal(index.keyEntities.get('team-a')?.isLeaf, true);
  assert.equal(index.keyEntities.get('dept-1')?.isLeaf, false);
});

test('expandAncestorKeys and flattenVisibleTree produce correct visible rows and guide flags', () => {
  const index = buildTreeIndex(SAMPLE_TREE);
  const expanded = expandAncestorKeys(['0-0-0-0'], index);
  assert.ok(expanded.includes('0-0'));
  assert.ok(expanded.includes('0-0-0'));

  const flattened = flattenVisibleTree(index, new Set(expanded));
  assert.deepEqual(
    flattened.map((n) => n.key),
    ['0-0', '0-0-0', '0-0-0-0', '0-0-0-1', '0-0-1', '0-1'],
  );
  // Last root node has isEnd[0] === true
  assert.equal(flattened[flattened.length - 1].isEnd[0], true);
  assert.equal(flattened[0].isEnd[0], false);
});

test('conductCheck and toggleCheckKey cascade accurately while skipping disableCheckbox nodes', () => {
  const index = buildTreeIndex(SAMPLE_TREE, undefined, { treeCheckable: true });

  // Checking 0-0-0-0 checks its interactive sibling-less parent 0-0-0 (0-0-0-1 has disableCheckbox)
  // and makes 0-0 halfChecked because 0-0-1 is unchecked
  const step1 = toggleCheckKey(
    '0-0-0-0',
    true,
    { checked: [], halfChecked: [] },
    index,
    false,
  );
  assert.ok(step1.checked.includes('0-0-0-0'));
  assert.ok(step1.checked.includes('0-0-0'));
  assert.ok(!step1.checked.includes('0-0-0-1'));
  assert.ok(step1.halfChecked.includes('0-0'));
  assert.ok(!step1.checked.includes('0-0'));

  // Checking 0-0-1 completes 0-0
  const step2 = toggleCheckKey('0-0-1', true, step1, index, false);
  assert.ok(step2.checked.includes('0-0'));
  assert.equal(step2.halfChecked.length, 0);

  // Unchecking 0-0 clears all interactive descendants
  const step3 = toggleCheckKey('0-0', false, step2, index, false);
  assert.deepEqual(step3.checked, []);
  assert.deepEqual(step3.halfChecked, []);

  // checkStrictly decouples parent and children
  const strict = toggleCheckKey(
    '0-0',
    true,
    { checked: [], halfChecked: [] },
    index,
    true,
  );
  assert.deepEqual(strict.checked, ['0-0']);
  assert.deepEqual(strict.halfChecked, []);
});

test('conductCheck handles multi-level deep uncheck from root cleanly', () => {
  const index = buildTreeIndex(SAMPLE_TREE, undefined, { treeCheckable: true });
  const filled = conductCheck(['0-1'], true, index);
  assert.deepEqual(filled.checked.sort(), ['0-1', '0-1-0', '0-1-1']);

  const partial = toggleCheckKey('0-1-0', false, filled, index, false);
  assert.deepEqual(partial.checked, ['0-1-1']);
  assert.deepEqual(partial.halfChecked, ['0-1']);
});

test('DnD helpers: calcDropPosition, isDescendantOrSelf, collectSubtreeKeys, and applyTreeDrop', () => {
  assert.equal(calcDropPosition(102, 100, 34), -1);
  assert.equal(calcDropPosition(117, 100, 34), 0);
  assert.equal(calcDropPosition(132, 100, 34), 1);

  const index = buildTreeIndex(SAMPLE_TREE);
  assert.equal(isDescendantOrSelf('0-0', '0-0-0-0', index), true);
  assert.equal(isDescendantOrSelf('0-0', '0-1-0', index), false);
  assert.deepEqual(collectSubtreeKeys('0-1', index), ['0-1', '0-1-0', '0-1-1']);

  // Circular drop is ignored safely
  const circular = applyTreeDrop(SAMPLE_TREE, {
    dragKey: '0-0',
    dropKey: '0-0-0-0',
    dropPosition: 0,
  });
  assert.equal(circular.length, 2);
  assert.equal(circular[0].key, '0-0');

  // Move 0-1-0 inside 0-0-1
  const movedInside = applyTreeDrop(SAMPLE_TREE, {
    dragKey: '0-1-0',
    dropKey: '0-0-1',
    dropPosition: 0,
  });
  const targetAudit = movedInside[0].children?.[1];
  assert.equal(targetAudit?.children?.[0]?.key, '0-1-0');
  assert.equal(movedInside[1].children?.length, 1);

  // Move 0-1 before 0-0
  const movedBefore = applyTreeDrop(SAMPLE_TREE, {
    dragKey: '0-1',
    dropKey: '0-0',
    dropPosition: -1,
  });
  assert.deepEqual(
    movedBefore.map((n) => n.key),
    ['0-1', '0-0'],
  );
});

test('updateTreeChildren, searchTreeNodes, calcRangeKeys, and calcVirtualRange work as expected', () => {
  const lazyTree: TreeDataNode[] = [{ key: 'root', title: 'Root' }];
  const updated = updateTreeChildren(lazyTree, 'root', [
    { key: 'child-1', title: 'Loaded Child', isLeaf: true },
  ]);
  assert.equal(updated[0].children?.length, 1);
  assert.equal(updated[0].children?.[0].key, 'child-1');

  const search = searchTreeNodes(SAMPLE_TREE, 'gateway');
  assert.deepEqual(search.matchedKeys, ['0-0-0-0']);
  assert.deepEqual(search.expandedKeys.sort(), ['0-0', '0-0-0']);

  const index = buildTreeIndex(SAMPLE_TREE);
  const flattened = flattenVisibleTree(index, new Set(['0-0', '0-0-0', '0-1']));
  const range = calcRangeKeys(flattened, '0-0-0-0', '0-1-0');
  assert.deepEqual(range, ['0-0-0-0', '0-0-0-1', '0-0-1', '0-1', '0-1-0']);

  const virtual = calcVirtualRange({
    totalCount: 10000,
    itemHeight: 34,
    viewportHeight: 340,
    scrollTop: 3400,
    overscan: 5,
  });
  assert.equal(virtual.totalHeight, 340000);
  assert.equal(virtual.startIndex, 95);
  assert.equal(virtual.endIndex, 115);
  assert.equal(virtual.offsetTop, 95 * 34);
});

test('buildTreeIndex computes exact siblingCount/index after duplicate keys and marks dirty-only children as leaf', () => {
  const dirty = [
    {
      key: 'p1',
      title: 'Parent with dirty-only children',
      children: [null, undefined] as unknown as TreeDataNode[],
    },
    { key: 'p1', title: 'Duplicate p1' },
    { key: 'p2', title: 'Second unique root' },
  ];

  const index = buildTreeIndex(dirty);
  assert.deepEqual(index.rootKeys, ['p1', 'p2']);
  assert.equal(index.keyEntities.get('p1')?.isLeaf, true);
  assert.equal(index.keyEntities.get('p1')?.siblingCount, 2);
  assert.equal(index.keyEntities.get('p1')?.index, 0);
  assert.equal(index.keyEntities.get('p2')?.siblingCount, 2);
  assert.equal(index.keyEntities.get('p2')?.index, 1);
});

test('applyTreeDrop and updateTreeChildren tolerate dirty null entries safely', () => {
  const dirty = [
    null as unknown as TreeDataNode,
    { key: 'a', title: 'Alpha', children: [undefined as unknown as TreeDataNode] },
    { key: 'b', title: 'Beta' },
  ];

  const dropped = applyTreeDrop(dirty, { dragKey: 'b', dropKey: 'a', dropPosition: -1 });
  assert.deepEqual(
    dropped.filter(Boolean).map((n) => n.key),
    ['b', 'a'],
  );

  const updated = updateTreeChildren(dirty, 'b', [{ key: 'b-1', title: 'B1', isLeaf: true }]);
  const bNode = updated.find((n) => n && n.key === 'b');
  assert.equal(bNode?.children?.[0]?.key, 'b-1');
});

test('Tree and Tree.DirectoryTree render cleanly via SSR renderToStaticMarkup', async () => {
  const React = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { ThemeProvider, createTheme } = await import('@mui/material/styles');
  const { Tree } = await import('../Tree');

  const theme = createTheme();
  const treeHtml = renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      { theme },
      React.createElement(Tree, {
        'aria-label': 'SSR Tree',
        checkable: true,
        showLine: true,
        defaultExpandAll: true,
        treeData: SAMPLE_TREE,
      }),
    ),
  );
  assert.ok(treeHtml.includes('role="tree"'));
  assert.ok(treeHtml.includes('Platform Core'));
  assert.ok(treeHtml.includes('SSO Gateway'));

  const dirHtml = renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      { theme },
      React.createElement(Tree.DirectoryTree, {
        'aria-label': 'SSR Dir Tree',
        height: 240,
        defaultExpandAll: true,
        treeData: SAMPLE_TREE,
      }),
    ),
  );
  assert.ok(dirHtml.includes('Billing Engine'));
});
