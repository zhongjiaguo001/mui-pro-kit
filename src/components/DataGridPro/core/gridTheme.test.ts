import test from 'node:test';
import assert from 'node:assert/strict';
import { createTheme } from '@mui/material/styles';
import {
  blendOverSurface,
  buildDataGridPalette,
  buildDataGridThemeVars,
} from '../gridStaticStyles';

test('blendOverSurface composites translucent overlays into opaque rgb strings', () => {
  assert.equal(blendOverSurface('#FFFFFF', '#000000', 0.04), 'rgb(245, 245, 245)');
  assert.equal(blendOverSurface('#1A1F26', '#FFFFFF', 0.065), 'rgb(41, 46, 52)');
  // Non-parseable CSS variables fall back safely without throwing
  assert.equal(
    blendOverSurface('var(--host-surface)', '#1976D2', 0.12),
    'var(--host-surface)',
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
});
