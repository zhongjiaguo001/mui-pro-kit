# Design System — mui-pro-kit Official Documentation Site

## Direction & Aesthetic Philosophy

`mui-pro-kit` uses the **Classic Component Library Documentation Canon** executed with architectural restraint and precision: calm neutral reading surfaces, 1px hairline structure, tabular technical metadata, and live interactive MUI components that stay 100% authentic to the library's own `<ThemeProvider>` tokens.

## Color & Surface Architecture

The documentation shell and all embedded live component demos share a single root MUI `<ThemeProvider>` (`src/docs-site/themeContext.tsx` + `src/theme.ts`), syncing Light/Dark mode and 4 WCAG AA primary accent presets (`MUI 蓝 #1976D2`, `翡翠青 #0F766E`, `靛青蓝 #4F46E5`, `琥珀橙 #C2410C`) in O(1).

| Role | Light Mode | Dark Mode |
| --- | --- | --- |
| Page Canvas | `#F8FAFC` | `#0F141B` |
| Elevated Paper / Demo Stage | `#FFFFFF` | `#1A1F26` |
| Left Rail Surface | `#FFFFFF` | `#111720` |
| Code Block / Subtle Stage | `#F8FAFC` / `#F1F5F9` | `#0D1117` / `#131922` |
| Structural Hairline Border | `#E2E8F0` | `rgba(148, 163, 184, 0.16)` |
| Primary Text | `rgba(0, 0, 0, 0.87)` | `rgba(255, 255, 255, 0.92)` |
| Secondary Text | `rgba(0, 0, 0, 0.60)` | `rgba(255, 255, 255, 0.68)` |

## Typography

- **UI & Documentation Prose**: `'Source Sans 3', 'Noto Sans SC', -apple-system, BlinkMacSystemFont, sans-serif` (design-matched Adobe/Google Latin + Simplified Chinese sibling faces).
- **Code, API Types, & Tabular Data**: `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace` with `font-variant-numeric: tabular-nums`.
- **Hierarchy**: Page `h1` at `1.6rem–1.9rem` (`2rem–2.55rem` on Overview Home), `h2` section titles at `1.25rem–1.35rem`, DemoCard `h3` titles at `0.96rem`, body copy constrained to `65–72ch` measure (`line-height: 1.65–1.75`).

## Layout & Navigation Shell

- **Sticky Masthead (`58px`)**: Brand wordmark + version pill, 5 top navigation sections, `Ctrl+K` quick-search palette trigger, 4 live accent dots, Light/Dark mode switch, GitHub link.
- **Documentation Pages (3-Column Shell)**:
  - Left persistent rail (`248px` on `lg+`, slide-out Drawer `<lg`) grouped into `指南`、`核心组件`、`演练场与架构`.
  - Center documentation & interactive stage column (`max-width: 920px`, or `1480px` wide mode on Workbench / Labs).
  - Right sticky On-This-Page TOC (`196px` on `lg+`) tracked via `IntersectionObserver` with smooth scroll.
- **Overview Home (`#/`)**: Full-width centered layout without left sidebar—asymmetric hero (narrative + `InstallCommandBar` + live tabbed component preview studio) followed by a structured component directory matrix and engineering/AI highlights.

## Core Documentation Primitives

- **`DemoCard`**: Specimen frame combining a live interactive canvas (`overflow: visible` so popovers never clip), hairline separator, scenario title/explanation with inline prop code styling, action buttons (reset / copy / expand code), and a collapsible syntax-highlighted TSX `CodeBlock`.
- **`ApiTable`**: Scannable 4-column table (`属性` / `说明` / `类型` / `默认值`) with monospace primary-tinted type pills and horizontal overflow scroll on narrow viewports.
- **`DocCallout`**: 1px-bordered tinted semantic callout (`info` / `tip` / `warning`) without heavy accent sidebars.
- **`InstallCommandBar`**: Multi-package-manager switcher (`npm` / `pnpm` / `yarn` / `bun`) with one-click clipboard copy.
