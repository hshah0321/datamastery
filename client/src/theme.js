// Data Mastery — Fluent-inspired MUI theme
import { createTheme } from '@mui/material/styles'

const palette = {
  primary: { main: '#0A74DA', contrastText: '#FFFFFF' }, // DM Blue
  secondary:{ main: '#0E7C17', contrastText: '#FFFFFF' }, // DM Green
  info:     { main: '#2B88D8' },
  success:  { main: '#138A36' },
  warning:  { main: '#FFB400' },
  error:    { main: '#D13434' },
  background:{ default: '#FFFFFF', paper: '#F7F9FC' },
  text:     { primary: '#0F172A', secondary: '#64748B' },
  divider:  '#E5E7EB'
}

const theme = createTheme({
  palette: { mode: 'light', ...palette },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: ['Inter','Segoe UI','system-ui','-apple-system','Roboto','Arial','sans-serif'].join(','),
    h1: { fontWeight: 700 }, h2: { fontWeight: 700 }, h3: { fontWeight: 700 },
    button: { textTransform: 'none', fontWeight: 600 }
  },
  components: {
    MuiButton: {
      styleOverrides: { root: { borderRadius: 8 }, containedPrimary: { boxShadow: '0 2px 6px rgba(10,116,218,0.25)' } }
    },
    MuiAppBar: { styleOverrides: { root: { boxShadow: '0 1px 2px rgba(0,0,0,0.06)' } } }
  }
})

export default theme
