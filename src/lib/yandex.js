// Клиент к посреднику Яндекс Музыки (dev/yandexProxy.js, работает только при npm run dev).
// Токен сюда не попадает: страница подключения отправляет его посреднику, и он живёт только в памяти сервера.
import { KEYS, getStored, setStored, EMPTY_OBJ, LEGACY_AUTH_KEY, currentProfileId } from './storage.js'
import { genreName } from './genres.js'

async function api(path, options) {
  let res
  try {
    res = await fetch(`/api/ym${path}`, options)
  } catch {
    throw new Error('Посредник Яндекс Музыки не отвечает. Запустите приложение через npm run dev.')
  }
  let data = {}
  try {
    data = await res.json()
  } catch {
    throw new Error('Посредник Яндекс Музыки не отвечает. Запустите приложение через npm run dev.')
  }
  if (!res.ok) throw new Error(data.error || `Ошибка ${res.status}`)
  return data
}

export const ymStatus = () => api('/status')
export const ymConnect = (token) =>
  api('/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) })
export const ymDisconnect = () => api('/token', { method: 'DELETE' })
export const ymProbe = () => api('/probe')

// Дописывает дни истории в браузер. День из Яндекса перезаписывается целиком свежими данными,
// остальные сохранённые дни остаются — так история растёт дальше 10 дней, которые отдаёт Яндекс.
export function applyHistory(days, genreNames = {}) {
  const incoming = {}
  for (const day of days) {
    incoming[day.date] = day.plays.map((p, i) => ({
      id: `${day.date}-${i}`,
      trackId: p.trackId,
      artist: p.artist ?? null,
      title: p.title ?? null,
      genre: genreName(p.genreCode, genreNames),
      durationSec: p.durationSec ?? null,
      context: p.context ?? null,
      source: 'yandex',
    }))
  }
  setStored(KEYS.history, (prev) => ({ ...prev, ...incoming }), EMPTY_OBJ)
  const keys = Object.keys(getStored(KEYS.history, EMPTY_OBJ)).sort()
  if (keys.length) setStored(KEYS.historyStart, keys[0])
  setStored(KEYS.ymLastSync, new Date().toISOString())
}

export async function syncHistory() {
  // История пишется в профиль, который был открыт при запуске синхронизации: если за это время вышли
  // или сменили профиль, ответ отбрасывается.
  const profile = currentProfileId()
  if (!profile) return 0
  const [{ days }, { genres }] = await Promise.all([api('/history'), api('/genres').catch(() => ({ genres: {} }))])
  if (currentProfileId() !== profile) return 0
  applyHistory(days, genres)
  return days.length
}

// Данные прежней демо-версии (с playedAt и без названий) больше не нужны.
// Демо было до профилей, поэтому проверяются только прежние общие ключи (без входа в профиль).
export function dropDemoHistory() {
  if (currentProfileId()) return
  const h = getStored(KEYS.history, null)
  const isDemo = h && Object.values(h).some((plays) => plays.some?.((p) => p.source === 'demo' || p.playedAt))
  if (isDemo) {
    setStored(KEYS.history, undefined)
    setStored(KEYS.historyStart, undefined)
    try {
      localStorage.removeItem(LEGACY_AUTH_KEY)
    } catch {
      // флаг больше не используется
    }
  }
}
