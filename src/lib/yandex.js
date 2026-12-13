// Клиент к посреднику Яндекс Музыки (dev/yandexProxy.js, работает только при npm run dev).
// Токен сюда не попадает: страница подключения отправляет его посреднику, и он живёт только в памяти сервера.
import { currentProfileId } from '../data/accounts.js'
import { saveHistoryDays } from '../data/journal.js'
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
  saveHistoryDays(incoming)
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
