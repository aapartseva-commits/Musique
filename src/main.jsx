import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MantineProvider } from '@mantine/core'
import { ModalsProvider } from '@mantine/modals'
import '@fontsource-variable/manrope'
import '@mantine/core/styles.css'
import '@mantine/carousel/styles.css'
import './index.css'
import App from './App.jsx'
import { theme, cssVariables, tokens } from './theme.js'

// Стиль — по DESIGN.md: тема и токены в src/theme.js.
const cssVariablesResolver = () => ({
  variables: cssVariables,
  // Второстепенный текст (c="dimmed") — графит secondary из DESIGN.md
  light: { '--mantine-color-dimmed': tokens.secondary },
  dark: {},
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MantineProvider theme={theme} defaultColorScheme="light" cssVariablesResolver={cssVariablesResolver}>
      <ModalsProvider labels={{ confirm: 'Удалить', cancel: 'Отмена' }}>
        <App />
      </ModalsProvider>
    </MantineProvider>
  </StrictMode>,
)
