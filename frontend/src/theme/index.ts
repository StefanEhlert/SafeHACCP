import { createTheme, type PaletteOptions } from '@mui/material/styles'

// SafeHACCP – Sicher. Sauber. Smart.
// Primär: Tiefblau/Marine, Minzgrün/Salbei
// Akzente: Korallenrot/Orange (kritisch), Goldgelb (Reinigung)

const marine = {
  main: '#1a365d',
  light: '#2c5282',
  dark: '#0f2744',
}

const mint = {
  main: '#38b2ac',
  light: '#81e6d9',
  dark: '#2c7a7b',
}

const coral = {
  main: '#ed8936',
  light: '#fbd38d',
  dark: '#dd6b20',
}

const gold = {
  main: '#ecc94b',
  light: '#faf089',
  dark: '#d69e2e',
}

const palette: PaletteOptions = {
  primary: { main: marine.main, light: marine.light, dark: marine.dark },
  secondary: { main: mint.main, light: mint.light, dark: mint.dark },
  error: { main: coral.main, light: coral.light, dark: coral.dark },
  warning: { main: gold.main, light: gold.light, dark: gold.dark },
  background: { default: '#f7fafc', paper: '#ffffff' },
}

export const lightTheme = createTheme({
  palette: {
    mode: 'light',
    ...palette,
  },
  typography: {
    fontFamily: '"Inter", "Segoe UI", Roboto, sans-serif',
    h4: { fontWeight: 600 },
    h5: { fontWeight: 600 },
    h6: { fontWeight: 600 },
  },
  shape: { borderRadius: 8 },
})

export const darkTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: marine.light, light: '#63b3ed', dark: marine.main },
    secondary: { main: mint.main, light: mint.light, dark: mint.dark },
    error: { main: coral.main, light: coral.light, dark: coral.dark },
    warning: { main: gold.main, light: gold.light, dark: gold.dark },
    background: { default: '#1a202c', paper: '#2d3748' },
  },
  typography: {
    fontFamily: '"Inter", "Segoe UI", Roboto, sans-serif',
    h4: { fontWeight: 600 },
    h5: { fontWeight: 600 },
    h6: { fontWeight: 600 },
  },
  shape: { borderRadius: 8 },
})

export { marine, mint, coral, gold }
