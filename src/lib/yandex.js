// Клиент к посреднику Яндекс Музыки (dev/yandexProxy.js, работает только при npm run dev).
// Токен сюда не попадает: страница подключения отправляет его посреднику, и он живёт только в памяти сервера.
import { accessTokenFor, isCurrentSession } from '../data/accounts.js'
import { saveHistoryDays } from '../data/journal.js'
import { genreName } from './genres.js'

const proxyUnavailable = 'Посредник Яндекс Музыки не отвечает. Запустите приложение через npm run dev.'

export class YandexRequestError extends Error {
  constructor(message, status = 0) {
    super(message)
    this.status = status
  }
}

async function api(path, identity, options) {
  if (!import.meta.env.DEV) throw new YandexRequestError(proxyUnavailable)
  const token = await accessTokenFor(identity)
  if (!token) throw new YandexRequestError('Войдите в Musique снова.', 401)

  const headers = new Headers(options?.headers)
  headers.set('Authorization', `Bearer ${token}`)
  let res, data
  try {
    res = await fetch(`/api/ym${path}`, { ...options, headers })
    data = await res.json()
  } catch {
    throw new YandexRequestError(proxyUnavailable)
  }
  if (!res.ok) throw new YandexRequestError(data.error || `Ошибка ${res.status}`, res.status)
  return data
}

export const ymStatus = async (identity) => import.meta.env.DEV ? api('/status', identity) : { connected: false }
export const ymConnect = (token, identity) =>
  api('/token', identity, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) })
export const ymDisconnect = (identity, signal) => api('/token', identity, { method: 'DELETE', signal })
export const ymProbe = (identity) => api('/probe', identity)
export const ymTrack = (id, identity) => api(`/track?id=${encodeURIComponent(id)}`, identity)

const synchronizations = new WeakMap()

export async function waitForHistorySync(identity) {
  // При ошибке синхронизации дни вне этого обновления остаются в базе.
  await synchronizations.get(identity)?.catch(() => {})
}

export async function syncHistory(identity) {
  if (!identity) throw new Error('Войдите в Musique снова.')
  const existing = synchronizations.get(identity)
  if (existing) return existing
  const operation = fetchAndSaveHistory(identity)
  synchronizations.set(identity, operation)
  try {
    return await operation
  } finally {
    synchronizations.delete(identity)
  }
}

// Дни, которые вернул Яндекс, заменяются транзакцией. Остальная история сохраняется.
async function fetchAndSaveHistory(identity) {
  if (!isCurrentSession(identity)) throw new Error('Войдите в Musique снова.')
  const [{ days, accountId }, { genres }] = await Promise.all([
    api('/history', identity), api('/genres', identity).catch(() => ({ genres: {} })),
  ])
  return saveHistoryDays(identity, days.map(({ date, plays }) => ({
    day: date,
    plays: plays.map((p) => ({
      track_id: p.trackId, artist: p.artist ?? null, title: p.title ?? null,
      genre: genreName(p.genreCode, genres), duration_sec: p.durationSec ?? null, context: p.context ?? null,
    })),
  })), accountId ?? null)
}
