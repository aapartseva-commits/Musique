import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import yandexProxy from './dev/yandexProxy.js'
import deezerProxy from './dev/deezerProxy.js'

export default defineConfig(({ command, isPreview, mode }) => {
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = loadEnv(mode, process.cwd())
  if (key && !key.startsWith('sb_publishable_')) {
    throw new Error('VITE_SUPABASE_PUBLISHABLE_KEY должен содержать publishable key Supabase.')
  }
  if (url) {
    const endpoint = URL.parse(url)
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(endpoint?.hostname)
    if (!endpoint || endpoint.username || endpoint.password || (endpoint.protocol !== 'https:' && !(local && endpoint.protocol === 'http:'))) {
      throw new Error('VITE_SUPABASE_URL должен быть HTTPS-адресом проекта Supabase.')
    }
  }

  // Посредники доступны только на сервере разработки.
  return {
    base: command === 'build' || isPreview ? '/Musique/' : '/',
    plugins: [react(), yandexProxy(), deezerProxy()],
  }
})
