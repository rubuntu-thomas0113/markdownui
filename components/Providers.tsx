'use client';

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { AppRouterCacheProvider } from '@mui/material-nextjs/v15-appRouter';
import { CssBaseline, ThemeProvider, type PaletteMode } from '@mui/material';
import { createNoteTheme } from '@/components/theme';

const ColorModeContext = createContext<{ mode: PaletteMode; toggleMode: () => void }>({
  mode: 'light',
  toggleMode: () => undefined,
});

export function useColorMode() {
  return useContext(ColorModeContext);
}

export function Providers({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<PaletteMode>('light');
  const theme = useMemo(() => createNoteTheme(mode), [mode]);
  const colorMode = useMemo(() => ({
    mode,
    toggleMode: () => setMode((current) => current === 'light' ? 'dark' : 'light'),
  }), [mode]);

  return (
    <AppRouterCacheProvider options={{ enableCssLayer: true }}>
      <ColorModeContext.Provider value={colorMode}>
        <ThemeProvider theme={theme}>
          <CssBaseline />
          {children}
        </ThemeProvider>
      </ColorModeContext.Provider>
    </AppRouterCacheProvider>
  );
}
