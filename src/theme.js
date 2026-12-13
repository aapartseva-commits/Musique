import { createTheme, rem } from '@mantine/core'

// Токены из DESIGN.md — единственный источник цветов и размеров в коде.
// При изменении DESIGN.md обновляй значения здесь.
export const tokens = {
  primary: '#1C1C1E',
  onPrimary: '#FFFFFF',
  secondary: '#6B6F76',
  accent: '#2B95D6',
  accentLight: '#8ACEF5',
  accentSoft: '#E6F4FD',
  accentStrong: '#0B6BA8',
  neutral: '#F4F6F8',
  surface: '#FFFFFF',
  surfaceMuted: '#ECEFF2',
  border: '#DFE3E8',
  onSurface: '#1C1C1E',
  error: '#C5221F',
  success: '#1E7B3A',
  overlay: '#000000B3',
}

// CSS-переменные для собственных стилей (src/index.css).
export const cssVariables = {
  '--md-primary': tokens.primary,
  '--md-on-primary': tokens.onPrimary,
  '--md-secondary': tokens.secondary,
  '--md-accent': tokens.accent,
  '--md-accent-light': tokens.accentLight,
  '--md-accent-soft': tokens.accentSoft,
  '--md-accent-strong': tokens.accentStrong,
  '--md-neutral': tokens.neutral,
  '--md-surface': tokens.surface,
  '--md-surface-muted': tokens.surfaceMuted,
  '--md-border': tokens.border,
  '--md-on-surface': tokens.onSurface,
  '--md-error': tokens.error,
  '--md-success': tokens.success,
  '--md-overlay': tokens.overlay,
}

const FONT = "'Manrope Variable', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"

// Палитры Mantine по 10 оттенков; ключевой цвет токена — оттенок [6].
const ink = ['#F2F2F3', '#E4E4E6', '#C8C8CC', '#A9A9AF', '#7D7D84', '#4A4A50', '#1C1C1E', '#141416', '#0D0D0E', '#000000']
const sky = ['#E6F4FD', '#CDE9FB', '#A9DAF8', '#8ACEF5', '#5DB9EE', '#41A8E3', '#2B95D6', '#1A80BF', '#0B6BA8', '#07517F']
const red = ['#FDECEB', '#F9D3D1', '#F1A9A5', '#E77D78', '#DD554F', '#D23A33', '#C5221F', '#A91C19', '#8C1714', '#6E110F']
const green = ['#E8F5EC', '#CDE9D6', '#A2D5B2', '#73BE8A', '#4CA86A', '#309350', '#1E7B3A', '#186831', '#135528', '#0D401E']

export const theme = createTheme({
  colors: { ink, sky, red, green },
  primaryColor: 'ink',
  primaryShade: 6,
  black: tokens.primary,
  white: tokens.surface,

  fontFamily: FONT,
  fontSizes: { xs: rem(12), sm: rem(13), md: rem(15), lg: rem(16), xl: rem(20) },
  lineHeights: { xs: '1.2', sm: '1.45', md: '1.5', lg: '1.5', xl: '1.25' },
  headings: {
    fontFamily: FONT,
    fontWeight: '700',
    sizes: {
      h1: { fontSize: rem(28), lineHeight: '1.15' }, // headline-lg
      h2: { fontSize: rem(22), lineHeight: '1.2' }, // headline-md
      h3: { fontSize: rem(17), lineHeight: '1.3' }, // headline-sm
      h4: { fontSize: rem(17), lineHeight: '1.3' },
      h5: { fontSize: rem(15), lineHeight: '1.3' },
      h6: { fontSize: rem(15), lineHeight: '1.3' },
    },
  },

  radius: { xs: rem(4), sm: rem(6), md: rem(10), lg: rem(16), xl: rem(9999) },
  defaultRadius: 'md',
  spacing: { xs: rem(4), sm: rem(8), md: rem(12), lg: rem(16), xl: rem(24) },
  shadows: { md: '0 8px 24px rgba(0, 0, 0, 0.12)' },

  components: {
    Button: {
      defaultProps: { size: 'md' },
      vars: (_theme, props) => (props.size === 'md' || props.size === undefined ? { root: { '--button-height': rem(44) } } : { root: {} }),
    },
    // Поля ввода — высота 44 px (input в DESIGN.md)
    Input: {
      vars: (_theme, props) => (props.size === 'md' || props.size === undefined ? { wrapper: { '--input-height': rem(44) } } : { wrapper: {} }),
    },
    TextInput: { defaultProps: { variant: 'filled', size: 'md' } },
    PasswordInput: { defaultProps: { variant: 'filled', size: 'md' } },
    NumberInput: { defaultProps: { variant: 'filled', size: 'md' } },
    Autocomplete: { defaultProps: { variant: 'filled', size: 'md' } },
    Select: { defaultProps: { variant: 'filled', size: 'md' } },
    Paper: { defaultProps: { withBorder: true, radius: 'lg' } },
    ActionIcon: { defaultProps: { radius: 'xl', variant: 'default', size: 40 } },
    Badge: { defaultProps: { radius: 'xl' } },
    Modal: { defaultProps: { radius: 'lg', padding: 24, shadow: 'md' } },
  },
})
