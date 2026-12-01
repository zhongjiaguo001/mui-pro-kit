# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Frontend engineers and engineering teams building React enterprise applications with Material UI (v7 / v9) who evaluate, integrate, and look up API documentation for `mui-pro-kit` components (and AI coding assistants referencing the same docs).

## Product Purpose

`mui-pro-kit` is an enterprise React UI component kit (`DataGridPro`, `DatePicker` / `RangePicker` / `CalendarPanel`, `Message`, `NavMenu`) built on Material UI and TanStack Table v9, packaged via Rslib as a tree-shakable npm library. The preview site serves as the official Chinese documentation and interactive showcase website: helping developers understand what the kit provides, install and adopt it quickly, try focused interactive examples with copyable TSX source code, inspect full API props/methods, and test full-scale enterprise scenarios in an integrated playground.

## Positioning

Combines MUI X DataGrid Pro and Ant Design v5 component ergonomics natively on Material UI `<ThemeProvider>` + TanStack Table v9 with zero manual CSS import required (static hot-path CSS auto-injected once via MUI `<GlobalStyles />` with O(1) theme token syncing) and first-class AI documentation (`llms.txt`, `docs/*.md`, Agent Skill).

## Operating Context

- Developers open the site locally (`npm run dev` / `npm run preview` via Rsbuild) or as a static deployment (`dist-demo/`) while building React + MUI admin systems, ERP/CRM ledgers, and SaaS dashboards.
- Visitors move fluidly between reading documentation, copying working TSX snippets, interacting with live demos in both Light and Dark themes, looking up exact prop types/defaults, and stress-testing features in the full enterprise workbench.

## Capabilities and Constraints

- Package name and brand: `mui-pro-kit` (`v0.1.2`, MIT license, GitHub `zhongjiaguo001/mui-pro-kit`).
- Language: Simplified Chinese (`zh-CN`) documentation and interactive examples.
- Theme: Global Light / Dark mode switcher and MUI accent presets that synchronously theme the entire website and every live component demo via MUI `<ThemeProvider>`.
- Component catalog:
  1. `DataGridPro` (`mui-pro-kit/data-grid`)
  2. `DatePicker` / `RangePicker` / `CalendarPanel` (`mui-pro-kit/date-picker`)
  3. `Message` (`mui-pro-kit/message`)
  4. `NavMenu` (`mui-pro-kit/nav-menu`)
- Preserve existing full-featured Enterprise Orders Workbench (`DataGridPro`), State Inspector, full parameter showcases (`MessageShowcase`, `DatePickerShowcase`, `NavMenuShowcase`), and Architecture Reference as dedicated playground/architecture pages accessible from site navigation.
- Library build (`npm run build` via `rslib.config.ts`) must remain untouched and clean—docs site code must not enter `src/index.ts` or library outputs.

## Brand Commitments

- Brand name: `mui-pro-kit`.
- Classic component-library official website architecture (Overview Home / Quick Start + left component sidebar + interactive scenario demo cards with expandable/copyable TSX code + complete API reference tables + right-side page outline TOC + dedicated full playground & architecture views).

## Evidence on Hand

- Authoritative component documentation: `README.md`, `llms.txt`, `docs/data-grid.md`, `docs/date-picker.md`, `docs/message.md`, `docs/nav-menu.md`, `skills/mui-pro-kit/SKILL.md`.
- Live component implementations in `src/components/DataGridPro/`, `src/components/DatePicker/`, `src/components/Message/`, `src/components/NavMenu/`.
- Real MUI theme factory and 4 WCAG AA accent presets in `src/theme.ts`.
- Existing enterprise sample data in `src/data/enterpriseOrders.ts` and full interactive showcases in `src/App.tsx`, `src/components/DatePickerShowcase.tsx`, `src/components/MessageShowcase.tsx`, `src/components/NavMenuShowcase.tsx`, `src/components/StateInspector.tsx`, `src/components/ArchitectureReference.tsx`.
- No external testimonials, commercial customer logos, or unmeasured performance benchmarks exist—do not fabricate any.

## Product Principles

1. Truthful runnable demos: every code snippet shown in a DemoCard matches the live component behavior rendered directly above it.
2. Authentic MUI theme fidelity: toggling Light/Dark or primary brand color updates both the docs chrome and every live component simultaneously.
3. Scannable progressive depth: start with minimal copyable examples, then advance to complex enterprise scenarios, complete API tables, and the full workbench.
4. Zero library bleed: keep all documentation site code isolated under `src/docs-site/` so npm package exports remain pure.

## Accessibility & Inclusion

- WCAG AA text contrast in both Light and Dark modes.
- Full keyboard navigation, visible focus rings, semantic landmarks (`header`, `nav`, `main`, `aside`), and responsive mobile drawer navigation.
