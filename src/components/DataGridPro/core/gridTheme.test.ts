import test from 'node:test';
import assert from 'node:assert/strict';
import { createTheme } from '@mui/material/styles';
import {
  blendOverSurface,
  buildDataGridPalette,
  buildDataGridThemeVars,
} from '../gridStaticStyles';
import { gridClasses } from '../gridClasses';

test('blendOverSurface composites translucent overlays into opaque rgb or CSS color-mix strings', () => {
  assert.equal(blendOverSurface('#FFFFFF', '#000000', 0.04), 'rgb(245, 245, 245)');
  assert.equal(blendOverSurface('#1A1F26', '#FFFFFF', 0.065), 'rgb(41, 46, 52)');
  // CSS custom properties (e.g. createTheme({ cssVariables: true })) compose via CSS color-mix()
  assert.equal(
    blendOverSurface('var(--host-surface)', '#1976D2', 0.12),
    'color-mix(in srgb, var(--host-surface) 88%, #1976D2 12%)',
  );
  // Non-parseable non-var strings fall back safely without throwing
  assert.equal(
    blendOverSurface('not-a-color', '#1976D2', 0.12),
    'not-a-color',
  );
});

test('buildDataGridPalette & buildDataGridThemeVars adapt cleanly to dark mode and custom accents', () => {
  const lightTheme = createTheme({
    palette: {
      mode: 'light',
      primary: { main: '#1976D2' },
      background: { paper: '#FFFFFF' },
    },
  });
  const darkTealTheme = createTheme({
    palette: {
      mode: 'dark',
      primary: { main: '#2DD4BF' },
      background: { paper: '#1A1F26' },
      divider: 'rgba(255, 255, 255, 0.12)',
    },
  });

  const lightPalette = buildDataGridPalette(lightTheme);
  const darkPalette = buildDataGridPalette(darkTealTheme);

  assert.equal(lightPalette.isDark, false);
  assert.equal(darkPalette.isDark, true);
  assert.equal(darkPalette.bg, '#1A1F26');
  assert.equal(darkPalette.primary, '#2DD4BF');
  assert.notEqual(darkPalette.rowHoverBg, lightPalette.rowHoverBg);
  assert.notEqual(darkPalette.rowSelectedBg, lightPalette.rowSelectedBg);
  // Sticky surfaces must remain opaque rgb(...) to prevent pinned-column bleed-through
  assert.match(darkPalette.rowHoverBg, /^rgb\(\d+, \d+, \d+\)$/);
  assert.match(darkPalette.rowSelectedBg, /^rgb\(\d+, \d+, \d+\)$/);
  assert.match(darkPalette.aggregationBg, /^rgb\(\d+, \d+, \d+\)$/);

  const darkVars = buildDataGridThemeVars(darkTealTheme);
  assert.equal(darkVars['--DataGrid-containerBackground'], '#1A1F26');
  assert.equal(darkVars['--DataGrid-pinnedBackground'], '#1A1F26');
  assert.equal(darkVars['--DataGrid-focusOutlineColor'], '#2DD4BF');
  assert.equal(darkVars['--DataGrid-rowBorderColor'], 'rgba(255, 255, 255, 0.12)');
  assert.equal(darkVars['--DataGrid-scrollShadowOpacity'], '0.42');
  assert.equal(darkVars['--DataGrid-pinnedTopBg'], darkPalette.pinnedTopBg);
  assert.equal(darkVars['--DataGrid-aggregationBg'], darkPalette.aggregationBg);
  assert.equal(darkVars['--DataGrid-cellRangeBg'], darkPalette.cellRangeBg);
  assert.equal(gridClasses.root, 'MuiDataGrid-root');
  assert.equal(gridClasses.row, 'MuiDataGrid-row');
  assert.equal(gridClasses.cell, 'MuiDataGrid-cell');
});

test('buildDataGridPalette & buildDataGridThemeVars support MUI createTheme({ cssVariables: true })', () => {
  const cssVarsTheme = createTheme({ cssVariables: true });
  const palette = buildDataGridPalette(cssVarsTheme);
  const vars = buildDataGridThemeVars(cssVarsTheme);

  assert.ok(
    palette.bg.startsWith('var('),
    `Expected CSS variable surface background, got: ${palette.bg}`,
  );
  assert.ok(
    palette.rowHoverBg.startsWith('color-mix('),
    `Expected CSS color-mix hover surface, got: ${palette.rowHoverBg}`,
  );
  assert.ok(
    palette.rowSelectedBg.startsWith('color-mix('),
    `Expected CSS color-mix selected surface, got: ${palette.rowSelectedBg}`,
  );
  assert.ok(
    vars['--DataGrid-containerBackground'].startsWith('var('),
    `Expected CSS variable containerBackground, got: ${vars['--DataGrid-containerBackground']}`,
  );
});

test('DataGridPro renders cleanly via SSR renderToStaticMarkup', async () => {
  const React = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { ThemeProvider } = await import('@mui/material/styles');
  const { DataGridPro } = await import('../DataGridPro');

  const theme = createTheme();
  const html = renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      { theme },
      React.createElement(DataGridPro, {
        id: 'ssr-grid',
        'aria-label': 'SSR Enterprise Grid',
        rows: [
          { id: 1, name: 'Alice', role: 'Engineer' },
          { id: 2, name: 'Bob', role: 'Architect' },
        ],
        columns: [
          { field: 'name', headerName: '姓名', width: 140 },
          { field: 'role', headerName: '角色', width: 140 },
        ],
      }),
    ),
  );
  assert.ok(html.includes('MuiDataGrid-root'));
  assert.ok(html.includes('role="grid"'));
  assert.ok(html.includes('SSR Enterprise Grid'));
  assert.ok(html.includes('Alice'));
  assert.ok(html.includes('Architect'));
});
