# Changelog

## 0.3.1 - 2026-12-03

### Fixes
- Fix `DataGridPro` live column resize failing to synchronize `React.memo` body rows, pinned column offsets, multi-level column group headers, aggregation footer, tree group rows, and lazy skeleton rows by tracking `effectiveColumnSizing` in `pinnedLayout`, `columnGroupHeaderRows`, `columnWindow`, and `GridLazySkeletonRow`, and clamping widths to `[minWidth, maxWidth]`.
- Fix `DataGridPro` column resize separator `mousedown` default behavior and click bubbling so resizing is not hijacked by parent HTML5 column drag-reorder or accidental header sort toggles.
- Fix `RangePicker` sequential manual start/end date entry on an empty picker discarding the previously entered draft bound before commit and normalization.

### Performance
- Move dynamic pixel widths/offsets and virtual scroll spacer dimensions out of Emotion `sx` into inline `style` across `DataGridPro` and move dynamic `inlineIndent` `paddingLeft` to inline `style` in `NavMenu`, ensuring zero `<style>` tag injections during live column resizing, virtual scrolling, and indent updates.
- Add multi-feature interaction, `React.memo` isolation, and zero-`<style>`-injection regression tests across all 7 component families (`87` UI tests + `132` core/SSR tests).

## 0.3.0 - 2026-12-03

### Features
- Align `DataGridPro` with MUI X styling architecture: scoped `GridRootStyles` (`name: 'MuiDataGrid'`, `slot: 'Root'`, `overridesResolver`), `useThemeProps`, exported `gridClasses`, `mui-pro-kit/data-grid/themeAugmentation`, `sx`/`className`/`style`/`id`/`data-testid`/`forwardRef`, column `cellClassName`/`headerClassName`, non-blocking body row/cell styles, and MUI `createTheme({ cssVariables: true })` support via CSS `color-mix()`.
- Standardize all remaining component families (`DatePicker`, `RangePicker`, `CalendarPanel`, `NavMenu`, `Select`, `Splitter`, `Tree`, `Message`) with MUI `useThemeProps`, `styled(..., { name: 'MuiPro*', slot: 'Root', overridesResolver })`, exported `*Classes`, `forwardRef`, `sx`/`id`/`data-testid` and native `aria-label`/`aria-labelledby`/`aria-describedby` forwarding, `NavMenu` dynamic `useTheme()` palette synchronization (`resolveNavMenuPalette`), and scoped `DatePicker` tabular styles (zero `<GlobalStyles />` leakage across the entire kit).
- Export unified `mui-pro-kit/themeAugmentation` covering all 9 registered MUI theme keys (`MuiDataGrid`, `MuiProDatePicker`, `MuiProRangePicker`, `MuiProCalendarPanel`, `MuiProNavMenu`, `MuiProSelect`, `MuiProSplitter`, `MuiProTree`, `MuiProMessage`), plus full-kit Node SSR (`renderToStaticMarkup`) and theme override integration tests.

### Refactor
- Decompose `DataGridPro.tsx` by extracting 7 cohesive domain hooks (`useGridEditHistory`, `useGridExport`, `useGridClipboard`, `useGridDataSource`, `useGridEditing`, `useGridReorder`, `useGridImperativeApi`).

### Documentation
- Update `README.md`, `llms.txt`, `skills/mui-pro-kit/SKILL.md`, all 7 component reference docs (`docs/*.md`), and interactive docs pages for full-kit MUI theming, `cssVariables`, and SSR support.

## 0.2.3 - 2026-12-02

### Features
- Add `Tree` and `Tree.DirectoryTree` (`mui-pro-kit/tree`) with hierarchical expansion, single/multiple/Shift-range selection, cascading & `checkStrictly` checkboxes, async `loadData`, drag-and-drop reordering, `showLine` guide connectors, WAI-ARIA keyboard navigation, 10,000-node virtual scrolling, SSR support, documentation (`docs/tree.md`), and RTL test coverage.

### Fixes
- Fix concurrent `loadData` calls overwriting `loadedKeys`, deduplicate rapid same-tick async triggers, and guard post-unmount state updates and callbacks.
- Guard `buildTreeIndex`, `expandAncestorKeys`, `applyTreeDrop`, `updateTreeChildren`, and controlled/uncontrolled array props against `null`/`undefined` dirty entries; fix `siblingCount`/`index` after duplicate key deduplication and normalize uncontrolled `multiple` → single mode switches.
- Stop double-click bubbling on switcher/checkbox slots, clear drag-and-drop drop indicators when leaving the tree, suppress pointer-click focus-visible flashes, handle collapsed active keyboard rows, and guard non-virtualized `scrollTo` when `CSS.escape` is unavailable.

### Performance
- Isolate `TreeNodeRow` `React.memo` via event-time `stateRef` callbacks, row-scoped `focusVisible`, primitive `fieldNames` / boolean `hasLoadData` dependencies, static `styled(Checkbox)` (`TreeCheckbox`), hoisted static props/defaults, and skipped redundant `conductCheck` / `createEventNode` allocations.

## 0.2.2 - 2026-12-02

### Features
- Add `Select` (`mui-pro-kit/select`) with authentic Material UI styling (`Outlined` / `Filled` / `Standard` / `Borderless` variants, MUI `Chip` multi-select/overflow tags, `Paper elevation={8}` + `MenuItem` dropdown rows), single/multiple/tags modes, inline search/filtering/sorting, `tokenSeparators`, `maxCount`, `maxTagCount`, grouped options, compound `<Select.Option>` / `<Select.OptGroup>`, virtualized 10,000+ item rendering, and RTL test coverage.

### Fixes
- Guard `Select` `buildFlattenedOptions` against `null`/`undefined` dirty option entries, block selecting disabled options in `tags` mode across `tokenSeparators`, `Enter`, and synthesized query rows, normalize uncontrolled `multiple` → `single` switches, and wrap non-element `removeIcon` nodes for MUI `Chip`.
- Isolate capture-phase `Escape` dismissal inside MUI `Dialog`/`Drawer` (including `popupRender` footers) and synchronize popup close/blur state when tabbing out of `popupRender` footers.

### Performance
- Replace per-row dynamic `sx` and virtual padding styles in `SelectDropdown` with static MUI `styled` components + `React.memo` (zero Emotion `<style>` injections during virtual scroll and keyboard navigation), stabilize trigger `ref` callbacks, adopt direct `@mui/material/*` imports, and hoist static icons.

### Documentation
- Document `Select` imports and reference link (`docs/select.md`) in `README.md`, and align `SelectDocsPage` and `docs/select.md` with Material UI size (`32 / 40 / 48px`) and `listItemHeight` (`36`) defaults.

## 0.2.1 - 2026-12-02

### Features
- Add `Splitter` (`mui-pro-kit/splitter`) with horizontal/vertical layouts, min/max bounds, controlled/uncontrolled sizing, collapsible panel size memory, lazy ghost preview dragging, RTL support, and WAI-ARIA keyboard resizing.
- Add Vitest + React Testing Library (`jsdom`) UI test suite (`npm test` / `npm run test:ui`) covering all five component packages.

### Fixes
- Fix `Splitter` non-`Splitter.Panel` child preservation, partially controlled sibling dragging, unmeasured/SSR collapse button state detection, strict size parsing, RTL `Home`/`End` keyboard steps, accurate `aria-valuemin`/`aria-valuemax`, mid-drag unmount cleanup, multi-pointer filtering, `pointercancel` rollback, and capture-phase `Escape` isolation inside MUI `Dialog`/`Drawer`.
- Fix `MessageStore` `Infinity`/`NaN`/overflow duration handling and re-entrant `open()` preservation inside `destroy()` `onClose` callbacks; pause `MessageNotice` countdown on keyboard focus/blur.
- Fix `NavMenu` item `className`/`style` forwarding, `position: fixed` arrow-key navigation, `Enter`/`Space` activation on horizontal and popup leaves, popup submenu keyboard traversal with `Escape` focus restoration, and `accordion` sync for popup submenus.
- Fix `RangePicker` stale closure when clearing partially disabled controlled ranges, enforce `disabledDate`/`minDate`/`maxDate` on range presets, isolate popup `Escape` dismissal inside MUI `Dialog`, eliminate double open-state sync, and add keyboard accessibility to `DatePicker` `multiple` mode.
- Fix `DataGridPro` `GridFooter` `pageSize <= 0` / out-of-range pagination guards and add missing `.MuiDataGrid-columnHeaderTitleContainer` class on sortable column headers.

### Performance
- Optimize `Splitter` `lazy` mode to update the ghost bar via direct DOM ref transform (zero React re-renders and zero Emotion style injections per drag frame), wrap `SplitBar` in `React.memo`, and move root/panel/bar styles to static MUI `styled` components.
- Cache `DataGridPro` `buildDataGridThemeVars` in a module-level `WeakMap<Theme, Record<string, string>>` and initialize the grid event bus via lazy `useState`.
- Convert all five component packages to direct `@mui/material/*` imports, hoist static icon JSX elements, remove `any` assertions, and align ref-sync layout effects with React 19 purity guidelines.

### Documentation
- Document `Splitter` imports, documentation link (`docs/splitter.md`), and `npm test` commands in `README.md`.

## 0.2.0 - 2026-12-01

### Features
- Add interactive documentation site and migrate local demo to Rsbuild with MUI CssBaseline (removing Tailwind CSS).
- Add optional `signal?: AbortSignal` to `GridGetRowsParams` and automatically cancel superseded, collapsed, unmounted, or off-screen `dataSource.getRows` requests.
- Add live midnight-aware `today` updates (`useToday` / `msUntilNextMidnight`) across `DatePicker`, `RangePicker`, and `CalendarPanel`.

### Fixes
- Fix `DataGridPro` dark mode tokens and subcomponent theme adaptation.
- Fix viewport lazy loading row identity mismatch for rows without explicit `id` / `getRowId` by preserving sparse absolute indices across TanStack Table, `idLookup`, `apiRef`, and render lookups.
- Fix canonical `rowId` resolution across `dataSource.updateRow`, `isCellEditable`, clipboard paste, autofill, range clear, and cell/row editing (eliminating hardcoded index `0` fallbacks).
- Harden `MessageStore` with silent unmount `dispose()`, re-entrant same-key revival safety, `onClose` error isolation, single-primary `MessageGlobalHost`, and documented unmount Promise lifecycle semantics.
- Fix tree-shakeable pure compound export for `DatePicker.RangePicker` and nested popup click-away handling in `NavMenu`.

### Performance
- Split `DataGridPro` body rendering into memoized `GridBodyRow`, `GridBodyCell`, and `GridLazySkeletonRow` components with row-scoped props.
- Stabilize inline array/object props (`rows`, `columns`, controlled models, `dataSource` wrappers, `NavMenu` keys/items) to avoid unnecessary recomputation and redundant `dataSource` fetches.
- Replace `JSON.stringify` state signatures in `DataGridPro` and `useDataGridPro` with zero-allocation structural equality helpers.
- Upgrade `apiRef.current.getRow` / `getColumn` to lazy O(1) lookups and eliminate full-key `Set` copying on viewport lazy scroll via direct `Map` + `loadedChunkIds` checks.
- Cache `NavMenu` horizontal mirror item widths and use `ResizeObserverEntry.contentRect.width` with `requestAnimationFrame` coalescing to avoid forced layout reads during resize.

## 0.1.2 - 2026-11-24

### Features
- Add MUI X v8-aligned `showToolbar` prop on `DataGridPro` (takes precedence over legacy `disableToolbar`, preserving backward compatibility).
- Extend `apiRef` (`GridApiPro`) for complete headless/external toolbar control:
  - Quick filter: `setQuickFilterValues(values)`
  - Panels & preferences: `showFilterPanel(field?, anchorEl?)`, `hideFilterPanel()`, `showColumnsPanel(anchorEl?)`, `hideColumnsPanel()`, `showPreferences(panel, anchorEl?)`, `hidePreferences()`, `setSidebarPanel(panel)`, `setChartsPanelOpen(open)`, `toggleChartsPanel()`
  - Export & print: `exportDataAsCsv(options?)`, `exportDataAsExcel(options?)`, `exportDataAsJson(options?)`, `exportDataAsPrint()`
  - Edit history: `undo()`, `redo()`, `getEditHistoryState()`
- Add controlled `chartsPanelOpen`, `onChartsPanelOpenChange`, and `defaultChartsPanelOpen` props, plus `editHistoryChange`, `sidebarPanelChange`, and `chartsPanelOpenChange` grid events.
- Forward full `GridToolbarRenderProps` to custom `slots.toolbar` components and export `GridToolbar`, `GridPreferencePanelsValue`, and panel/toolbar helper utilities.
- Update demo showcase (`App.tsx` & `StateInspector.tsx`) with a clean external control bar (`showToolbar={false}`) and expanded `apiRef` command actions.

### Fixes
- Fix column header menu "Filter" and "Manage Columns" actions when the built-in toolbar is hidden by gracefully falling back to the docked right sidebar (`GridSidebar`).
- Fix `setQuickFilterText` and `clearAllFilters` dependency arrays in `useDataGridPro`, keep internal quick filter input synced with external `filterModel.quickFilterValues`, and clear detached popover anchors when toggling toolbar visibility.

### Documentation
- Document `showToolbar`, controlled `chartsPanelOpen`, external-control `apiRef` methods, full `slots.toolbar` props, and an external toolbar integration recipe in `docs/data-grid.md` and `src/components/DataGridPro/README.md`.
