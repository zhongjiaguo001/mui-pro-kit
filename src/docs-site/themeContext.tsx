import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CssBaseline, GlobalStyles } from '@mui/material';
import { ThemeProvider, type PaletteMode } from '@mui/material/styles';
import {
  MUI_ACCENT_PRESETS,
  createMuiDateTheme,
  type MuiAccentKey,
} from '../theme';

interface DocsThemeContextValue {
  mode: PaletteMode;
  accent: MuiAccentKey;
  setMode: (mode: PaletteMode) => void;
  toggleMode: () => void;
  setAccent: (accent: MuiAccentKey) => void;
}

const MODE_STORAGE_KEY = 'mui_pro_kit_docs_mode_v1';
const ACCENT_STORAGE_KEY = 'mui_pro_kit_docs_accent_v1';

const DocsThemeContext = createContext<DocsThemeContextValue | null>(null);

function readInitialMode(): PaletteMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(MODE_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage access failures in restricted environments.
  }
  return 'light';
}

function readInitialAccent(): MuiAccentKey {
  if (typeof window === 'undefined') return 'blue';
  try {
    const saved = window.localStorage.getItem(ACCENT_STORAGE_KEY);
    if (MUI_ACCENT_PRESETS.some((item) => item.key === saved)) {
      return saved as MuiAccentKey;
    }
  } catch {
    // Ignore storage access failures.
  }
  return 'blue';
}

export const DocsThemeProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [mode, setModeState] = useState<PaletteMode>(readInitialMode);
  const [accent, setAccentState] = useState<MuiAccentKey>(readInitialAccent);

  const setMode = useCallback((next: PaletteMode) => {
    setModeState(next);
    try {
      window.localStorage.setItem(MODE_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const toggleMode = useCallback(() => {
    setModeState((prev) => {
      const next: PaletteMode = prev === 'light' ? 'dark' : 'light';
      try {
        window.localStorage.setItem(MODE_STORAGE_KEY, next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const setAccent = useCallback((next: MuiAccentKey) => {
    setAccentState(next);
    try {
      window.localStorage.setItem(ACCENT_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const theme = useMemo(() => createMuiDateTheme(mode, accent), [mode, accent]);

  useEffect(() => {
    document.documentElement.dataset.docsTheme = mode;
  }, [mode]);

  const docsGlobalStyles = useMemo(
    () => ({
      'html, body': {
        backgroundColor: mode === 'dark' ? '#0F141B' : '#F8FAFC',
      },
      '.docs-anchor-target': {
        scrollMarginTop: '80px',
      },
      '@media print': {
        'header, aside': {
          display: 'none !important',
        },
      },
    }),
    [mode],
  );

  const contextValue = useMemo<DocsThemeContextValue>(
    () => ({ mode, accent, setMode, toggleMode, setAccent }),
    [mode, accent, setMode, toggleMode, setAccent],
  );

  return (
    <DocsThemeContext.Provider value={contextValue}>
      <ThemeProvider theme={theme}>
        <CssBaseline enableColorScheme />
        <GlobalStyles styles={docsGlobalStyles} />
        {children}
      </ThemeProvider>
    </DocsThemeContext.Provider>
  );
};

export function useDocsTheme(): DocsThemeContextValue {
  const ctx = useContext(DocsThemeContext);
  if (!ctx) {
    throw new Error('useDocsTheme must be used within DocsThemeProvider');
  }
  return ctx;
}
