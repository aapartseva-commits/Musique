import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import yandexProxy from './dev/yandexProxy.js'

// https://vite.dev/config/
export default defineConfig({
  // yandexProxy — посредник пробы Яндекс Музыки, только для npm run dev (в сборку не попадает)
  plugins: [react(), yandexProxy()],
})
