import { createTheme, type PaletteMode } from '@mui/material/styles';

export function createNoteTheme(mode: PaletteMode) {
  const dark = mode === 'dark';
  return createTheme({
    palette: {
      mode,
      primary: { main: dark ? '#CBD8F1' : '#253C63', contrastText: dark ? '#142033' : '#FFFFFF' },
      secondary: { main: '#E9B44C', contrastText: '#17243A' },
      background: { default: dark ? '#121821' : '#F5F6F8', paper: dark ? '#1A2230' : '#FFFFFF' },
      text: { primary: dark ? '#E1E7F0' : '#233044', secondary: dark ? '#A1AEC0' : '#687589' },
      divider: dark ? 'rgba(212,226,247,.12)' : 'rgba(29,46,73,.10)',
      info: { main: dark ? '#94B9ED' : '#416AA3' },
      warning: { main: dark ? '#F1C17D' : '#9E6A21' },
      success: { main: dark ? '#8FC5B3' : '#34755F' },
    },
    typography: {
      fontFamily: 'var(--font-ui), Arial, sans-serif',
      h1: { fontWeight: 750, letterSpacing: '-.035em', lineHeight: 1.22 },
      h2: { fontWeight: 700, letterSpacing: '-.025em', lineHeight: 1.35 },
      h3: { fontWeight: 700, letterSpacing: '-.02em', lineHeight: 1.4 },
      body1: { fontSize: '1rem', lineHeight: 1.8 },
      body2: { fontSize: '.875rem', lineHeight: 1.65 },
      button: { textTransform: 'none', fontWeight: 650, letterSpacing: 0 },
    },
    shape: { borderRadius: 8 },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          '*': { boxSizing: 'border-box' },
          '::selection': { background: 'rgba(233,180,76,.32)' },
          body: { margin: 0, '--note-code-bg': dark ? '#242E3D' : '#F0F3F7', '--note-code-fg': dark ? '#C5B9F8' : '#7253A0' },
        },
      },
      MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { borderRadius: 6 } } },
      MuiIconButton: { styleOverrides: { root: { borderRadius: 6 } } },
      MuiTooltip: { defaultProps: { arrow: true } },
    },
  });
}
