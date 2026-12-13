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

export const ymStatus = (identity) => api('/status', identity)
export const ymConnect = (token, identity) =>
  api('/token', identity, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) })
export const ymDisconnect = (identity, signal) => api('/token', identity, { method: 'DELETE', signal })
export const ymProbe = (identity) => api('/probe', identity)
export const ymTrack = (id, identity) => api(`/track?id=${encodeURIComponent(id)}`, identity)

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
  saveHistoryDays(incoming)
}

export async function syncHistory(identity) {
  // История пишется в профиль, который был открыт при запуске синхронизации: если за это время вышли
  // или сменили профиль, ответ отбрасывается.
  if (!isCurrentSession(identity)) return 0
  const [{ days }, { genres }] = await Promise.all([api('/history', identity), api('/genres', identity).catch(() => ({ genres: {} }))])
  if (!isCurrentSession(identity)) return 0
  applyHistory(days, genres)
  return days.length
}
