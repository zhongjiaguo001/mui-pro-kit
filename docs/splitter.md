# Splitter Documentation (AI-Ready Reference)

> **Architecture**: Ant Design v5/v6-compatible resizable split-pane layout container built natively on Material UI (`Box`, `useTheme`, `alpha`, `@mui/icons-material`) with a pure headless layout/drag/collapse math engine (`splitterCore`).

---

## 1. Module Entry

```ts
import {
  Splitter,
  SplitterPanel,
  type SplitterProps,
  type SplitterPanelProps,
  type SplitterLayout,
  type SplitterCollapsible,
  type SplitterCollapsibleConfig,
  type SplitterShowCollapsibleIcon,
} from 'mui-pro-kit/splitter';
// Also re-exported from 'mui-pro-kit'
```

### Theming & Styles
- Automatically inherits Light/Dark mode, `palette.primary`, `divider`, and `direction` (`ltr`/`rtl`) from the host application's MUI `<ThemeProvider>`.
- Registered as `MuiProSplitter` (`useThemeProps` + `overridesResolver` + exported `splitterClasses`, typed via `mui-pro-kit/themeAugmentation`), supporting `forwardRef<HTMLDivElement>`, Node SSR, and native `aria-label`/`aria-labelledby`/`aria-describedby`/`id`/`data-testid` forwarding.
- Does **not** require `mui-pro-kit/styles.css`.

---

## 2. Critical Rules for AI Code Generation

1. **Parent Container Must Have Explicit Height/Width**: `<Splitter>` fills `width: 100%; height: 100%` of its parent. Always give the outer wrapper (or `<Splitter style={{ height: ... }} />` / `sx={{ height: ... }}`) a concrete size along the split axis, especially for `layout="vertical"`.
2. **Compound Panel Syntax**: Always pass `<Splitter.Panel>` (or `SplitterPanel`) as direct children (conditional renders and `React.Fragment` are supported).
3. **Controlled vs Uncontrolled**:
   - Uncontrolled: pass `defaultSize` (`number` px, `'240px'`, or `'30%'`) and optional `min` / `max`.
   - Controlled: pass `size` on panels and sync state in `Splitter`'s `onResize={(sizes) => setSizes(sizes)}`.
4. **Collapsible Semantics**:
   - `collapsible={true}` enables both `start` and `end` collapse directions with `showCollapsibleIcon: 'auto'`.
   - Object form: `{ start?: boolean, end?: boolean, showCollapsibleIcon?: boolean | 'auto' }`:
     - `start: true`: panel can collapse toward the start (left/top) edge via the bar immediately after it.
     - `end: true`: panel can collapse toward the end (right/bottom) edge via the bar immediately before it.
5. **Non-Resizable Boundaries**: A split bar is draggable only when **both** adjacent panels have `resizable !== false`.
6. **Lazy Mode**: Enable `lazy` when panels host heavy DataGridPro tables or charts—only the ghost preview line moves during drag, and `onResize` commits once on pointer release.

---

## 3. Quick Start Examples

### Nested IDE-Style Layout with Collapse
```tsx
import { Splitter } from 'mui-pro-kit/splitter';

export function WorkbenchSplit() {
  return (
    <Splitter style={{ height: 420 }}>
      <Splitter.Panel defaultSize="25%" min={180} max={360} collapsible={{ start: true }}>
        Sidebar Navigation
      </Splitter.Panel>
      <Splitter.Panel min={320}>
        <Splitter layout="vertical">
          <Splitter.Panel defaultSize="65%" min={140}>
            Main Content
          </Splitter.Panel>
          <Splitter.Panel min={96} collapsible={{ end: true }}>
            Console / Details
          </Splitter.Panel>
        </Splitter>
      </Splitter.Panel>
    </Splitter>
  );
}
```

---

## 4. API Reference

### 4.1 `SplitterProps`

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `layout` | `'horizontal' \| 'vertical'` | `'horizontal'` | Split axis direction. |
| `orientation` | `'horizontal' \| 'vertical'` | `undefined` | Alias for `layout` (Ant Design v6 compatible). |
| `lazy` | `boolean` | `false` | Shows a clamped preview ghost bar while dragging; commits on release. |
| `draggerIcon` | `ReactNode` | Built-in grip | Custom drag handle icon rendered at bar center. |
| `collapsibleIcon` | `{ start?: ReactNode; end?: ReactNode }` | Chevron icons | Custom icons for collapse/expand triggers. |
| `onResizeStart` | `(sizes: number[]) => void` | `undefined` | Called when drag/keyboard resize begins. |
| `onResize` | `(sizes: number[]) => void` | `undefined` | Called during resize (or on release in `lazy` mode). |
| `onResizeEnd` | `(sizes: number[]) => void` | `undefined` | Called when drag/keyboard resize finishes. |
| `onCollapse` | `(collapsed: boolean[], sizes: number[]) => void` | `undefined` | Called when a panel collapses or expands. |
| `classNames` / `styles` | `SplitterSemanticClassNames / Styles` | `undefined` | Slot overrides (`root`, `panel`, `dragger`, `draggerIcon`, `collapseButton`). |
| `dir` | `'ltr' \| 'rtl'` | `theme.direction` | Text direction override. |
| `sx` | `SxProps<Theme>` | `undefined` | MUI system styles for root container (`id`, `data-testid`, and `ref` are also forwarded to the root `<div>`). |

### 4.2 `SplitterPanelProps`

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `defaultSize` | `number \| string` | Auto share | Initial size (`px` number, `'240px'`, or `'30%'`). |
| `size` | `number \| string` | `undefined` | Controlled size (pair with `onResize`). |
| `min` / `max` | `number \| string` | `0` / container | Minimum and maximum allowed panel size. |
| `resizable` | `boolean` | `true` | Whether adjacent bars can resize this panel. |
| `collapsible` | `boolean \| { start?, end?, showCollapsibleIcon? }` | `false` | Enables quick collapse/expand buttons with cached size restoration. |

---

## 5. Exported Pure Headless Utilities (`splitterCore`)

Exported from `mui-pro-kit/splitter`:
`parseSizeValue`, `normalizeCollapsible`, `getPanelBounds`, `resolvePanelSizes`, `sizesToPercentages`, `isPanelCollapsed`, `computeDragSizes`, `getSplitBarCapabilities`, `computeCollapseSizes`, `computeKeyboardStepDelta`.
