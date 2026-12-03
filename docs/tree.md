# Tree & DirectoryTree (`mui-pro-kit/tree`)

Enterprise hierarchical tree component referencing Ant Design's `Tree` / `Tree.DirectoryTree` feature set, built natively with Material UI (`@mui/material`, `@mui/icons-material`, `@emotion/styled`) and a pure headless engine (`treeCore`).

## Imports

```tsx
import {
  Tree,
  DirectoryTree,
  treeClasses,
  applyTreeDrop,
  searchTreeNodes,
  updateTreeChildren,
  type TreeDataNode,
  type TreeRef,
} from 'mui-pro-kit/tree';
// Or from root:
import { Tree, treeClasses } from 'mui-pro-kit';
// Optional MUI theme augmentation (`MuiProTree`):
import type {} from 'mui-pro-kit/themeAugmentation';
```

### Theming & Attributes
- Registered as `MuiProTree` (`useThemeProps` + `overridesResolver` + exported `treeClasses`), supporting `createTheme({ components: { MuiProTree: { defaultProps, styleOverrides } } })`, Node SSR, and native `id`, `data-testid`, `aria-label`, `aria-labelledby`, `aria-describedby`, `sx`, `className`, and `style` forwarding.

## Quick Example

```tsx
import { useState } from 'react';
import { Tree, type TreeDataNode, type TreeKey } from 'mui-pro-kit/tree';

const treeData: TreeDataNode[] = [
  {
    key: 'platform',
    title: 'Platform Engineering',
    children: [
      { key: 'design-system', title: 'Design System' },
      { key: 'runtime', title: 'Core Runtime' },
    ],
  },
];

export function Example() {
  const [checkedKeys, setCheckedKeys] = useState<TreeKey[]>(['design-system']);

  return (
    <Tree
      checkable
      defaultExpandAll
      treeData={treeData}
      checkedKeys={checkedKeys}
      onCheck={(keys) => setCheckedKeys(Array.isArray(keys) ? keys : keys.checked)}
    />
  );
}
```

## Key Features & Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `treeData` | `TreeDataNode[]` | `[]` | Hierarchical data source (`key`, `title`, `children`, `disabled`, `disableCheckbox`, `selectable`, `checkable`, `isLeaf`, `icon`, `switcherIcon`). |
| `fieldNames` | `{ key?, title?, children? }` | `{ key: 'key', title: 'title', children: 'children' }` | Custom property mapping. |
| `checkable` | `boolean` | `false` | Renders Material UI `Checkbox` before each node with automatic cascade & `indeterminate` parent state. |
| `checkStrictly` | `boolean` | `false` | Decouples parent/child checkbox states; `onCheck` returns `{ checked, halfChecked }`. |
| `checkedKeys` / `defaultCheckedKeys` | `TreeKey[] \| { checked, halfChecked }` | — | Controlled or uncontrolled checked keys. |
| `expandedKeys` / `defaultExpandedKeys` | `TreeKey[]` | — | Controlled or uncontrolled expanded keys (`defaultExpandAll`, `defaultExpandParent`, `autoExpandParent`). |
| `selectedKeys` / `defaultSelectedKeys` | `TreeKey[]` | — | Controlled or uncontrolled selected keys (`selectable`, `multiple`). |
| `blockNode` | `boolean` | `false` (`true` in `DirectoryTree`) | Full-width row highlight vs content-fitted highlight. |
| `showIcon` / `icon` | `boolean` / `ReactNode \| (props) => ReactNode` | `false` | Display custom or per-node MUI icons. |
| `showLine` | `boolean \| { showLeafIcon? }` | `false` | Render subtle Material UI divider guide lines and optional leaf icon. |
| `switcherIcon` | `ReactNode \| (props) => ReactNode` | `KeyboardArrowRightIcon` | Custom expand/collapse indicator. |
| `titleRender` | `(nodeData) => ReactNode` | — | Custom title renderer (e.g. search keyword highlight or status badges). |
| `filterTreeNode` | `(node) => boolean` | — | Highlights matching nodes with primary MUI tint. |
| `loadData` / `loadedKeys` / `onLoad` | `(node) => Promise<void>` | — | Async lazy loading with MUI `CircularProgress` indicator. Use `updateTreeChildren` to attach children immutably. |
| `draggable` / `allowDrop` / `onDrop` | `boolean \| fn \| { icon?, nodeDraggable? }` | `false` | Drag-and-drop reordering with top/inside/bottom drop indicators and automatic cycle prevention. Use `applyTreeDrop` to update `treeData`. |
| `height` / `virtual` / `itemHeight` | `number` / `boolean` / `number` | `virtual: true`, `itemHeight: 34` | Windowed virtual scrolling for 10,000+ nodes with zero per-row runtime Emotion style injection. |
| `ref` (`TreeRef`) | `{ scrollTo, focus, blur }` | — | Imperatively scroll to any node key or manage focus. |
| `className` / `style` / `sx` | `string` / `CSSProperties` / `SxProps<Theme>` | `undefined` | Custom root class name, inline styles, and MUI `sx` overrides. |

## `Tree.DirectoryTree`

`Tree.DirectoryTree` (also exported as `DirectoryTree`) extends `Tree` with:
- Built-in Material UI folder/file icons (`FolderOpenOutlined`, `FolderOutlined`, `InsertDriveFileOutlined`)
- `blockNode = true`, `showIcon = true`
- `expandAction?: false | 'click' | 'doubleClick'` (default `'click'`)
- Multi-select with `Ctrl`/`Meta` click (toggle) and `Shift` click (contiguous visible range) when `multiple={true}`.

## Keyboard & Accessibility

Implements WAI-ARIA TreeView (`role="tree"`, `role="treeitem"`, `aria-level`, `aria-expanded`, `aria-selected`, `aria-checked`, `aria-activedescendant`):
- `ArrowDown` / `ArrowUp`: Move focus across visible rows
- `ArrowRight`: Expand collapsed parent, or move to first child when already expanded
- `ArrowLeft`: Collapse expanded parent, or move to parent node
- `Home` / `End`: Jump to first / last visible node
- `Enter`: Select active node (and toggle folder in `DirectoryTree`)
- `Space`: Toggle checkbox when `checkable`, otherwise select

## Pure Headless Helpers (`treeCore`)

- `applyTreeDrop(treeData, { dragKey, dropKey, dropPosition }, fieldNames?)`: Immutable drag-and-drop reorder helper with cycle guard.
- `updateTreeChildren(treeData, targetKey, children, fieldNames?)`: Immutable helper for `loadData`.
- `searchTreeNodes(treeData, query, fieldNames?)`: Returns `{ matchedKeys, expandedKeys }` for searchable trees.
- `conductCheck`, `toggleCheckKey`, `buildTreeIndex`, `flattenVisibleTree`, `calcVirtualRange`.
