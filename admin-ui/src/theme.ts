import { createTheme } from '@mui/material/styles'

export const theme = createTheme({
  palette: {
    primary: { main: '#1a365d', light: '#2c5282', dark: '#0f2744' },
    secondary: { main: '#38b2ac', light: '#81e6d9', dark: '#2c7a7b' },
  },
  typography: { fontFamily: '"Inter","Segoe UI",Roboto,sans-serif' },
})
