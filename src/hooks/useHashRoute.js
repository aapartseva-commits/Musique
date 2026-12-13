import { useSyncExternalStore } from 'react'
import { isValidKey } from '../lib/date.js'

// Маршруты: #/calendar, #/calendar/ГГГГ-ММ, #/day/ГГГГ-ММ-ДД, #/yandex (подключение), #/settings,
// #/add-account (вход ещё в один аккаунт)
export function parseHash(hash) {
  const path = hash.replace(/^#\/?/, '')
  const [name, param] = path.split('/')
  if (name === 'yandex') return { name: 'yandex' }
  if (name === 'settings') return { name: 'settings' }
  if (name === 'add-account') return { name: 'add-account' }
  if (name === 'day' && param && isValidKey(param)) return { name: 'day', date: param }
  if (name === 'calendar') {
    const m = /^(\d{4})-(\d{2})$/.exec(param || '')
    if (m && Number(m[2]) >= 1 && Number(m[2]) <= 12) return { name: 'calendar', year: Number(m[1]), month: Number(m[2]) - 1 }
    return { name: 'calendar' }
  }
  return { name: 'home' }
}

const subscribe = (cb) => {
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}

export function useHashRoute() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  return parseHash(hash)
}

export const navigate = (hash) => {
  window.location.hash = hash
}
