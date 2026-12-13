import { serviceLabel } from './trackLinks.js'

// Вес трека без длительности в преобладающих жанре и темпе.
export const UNKNOWN_DURATION_WEIGHT_SEC = 210

export function tempoCategory(bpm) {
  if (bpm < 90) return 'Медленный'
  if (bpm <= 120) return 'Средний'
  return 'Быстрый'
}

// Все прослушивания дня: из Яндекс Музыки (каждое прослушивание отдельно, повторы сохраняются)
// и добавленные вручную. Времени внутри дня нет — Яндекс отдаёт только дату.
// bpmCache — BPM из Deezer по trackId (0 = не найден).
export function getDayPlays(dateKey, history, manualTracks, bpmCache = {}) {
  const fromYandex = (history?.[dateKey] || [])
    .filter((p) => p.title)
    .map((p) => ({
      id: p.id,
      key: `ya:${p.trackId}`,
      trackId: p.trackId,
      artist: p.artist,
      title: p.title,
      genre: p.genre,
      bpm: bpmCache[p.trackId] || null,
      durationSec: p.durationSec ?? null,
      context: p.context,
      source: 'yandex',
    }))
  const manual = manualTracks
    .filter((m) => m.date === dateKey)
    .map((m) => {
      // Старые записи (только Яндекс Музыка) хранили trackId без service.
      const service = m.service || 'yandex'
      const serviceId = m.serviceId || m.trackId
      return {
        id: m.id,
        key: `${service === 'yandex' ? 'ya' : service}:${serviceId}`,
        artist: m.artist,
        title: m.title,
        genre: m.genre || null,
        bpm: m.bpm ?? null,
        durationSec: m.durationSec ?? null,
        source: 'manual',
        url: m.url,
        serviceLabel: serviceLabel(service),
      }
    })
  return [...fromYandex, ...manual]
}

function topBySeconds(map) {
  let best = null
  for (const [name, sec] of map) if (!best || sec > best[1]) best = [name, sec]
  return best ? best[0] : null
}

const byCountThenTime = (a, b) => b.count - a.count || b.totalSec - a.totalSec

// Итоги дня. chosenKey — песня дня, выбранная пользователем (если есть).
// - песня дня — больше всего прослушиваний (при равенстве — дольше звучала);
// - totalSec — сумма длительностей прослушиваний из Яндекс Музыки (ручные треки не входят);
// - plays — прослушивания по трекам для диаграммы (только из Яндекс Музыки);
// - жанр — по минутам, темп — по BPM (ручные треки учитываются в обоих).
export function summarizeDay(plays, chosenKey) {
  const tracks = new Map()
  const listened = new Map()
  const genres = new Map()
  const tempos = new Map()
  let totalSec = 0

  for (const p of plays) {
    const t = tracks.get(p.key) || { key: p.key, artist: p.artist, title: p.title, count: 0, totalSec: 0 }
    t.count += 1
    t.totalSec += p.durationSec ?? 0
    tracks.set(p.key, t)

    if (p.source === 'yandex') {
      totalSec += p.durationSec ?? 0
      const l = listened.get(p.key) || { key: p.key, artist: p.artist, title: p.title, count: 0, totalSec: 0 }
      l.count += 1
      l.totalSec += p.durationSec ?? 0
      listened.set(p.key, l)
    }
    const weight = p.durationSec ?? UNKNOWN_DURATION_WEIGHT_SEC
    if (p.genre) genres.set(p.genre, (genres.get(p.genre) || 0) + weight)
    if (p.bpm) {
      const c = tempoCategory(p.bpm)
      tempos.set(c, (tempos.get(c) || 0) + weight)
    }
  }

  const candidates = [...tracks.values()].sort(byCountThenTime)
  const autoSong = candidates[0] || null
  const chosen = chosenKey ? tracks.get(chosenKey) : null

  return {
    candidates,
    autoSong,
    song: chosen || autoSong,
    isChosen: Boolean(chosen),
    trackPlays: [...listened.values()].sort(byCountThenTime),
    playsCount: [...listened.values()].reduce((s, t) => s + t.count, 0),
    totalSec,
    genre: topBySeconds(genres),
    tempo: topBySeconds(tempos),
  }
}

// 245 → '4:05'
export const formatDuration = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`

export const formatMinutes = (sec) => {
  const min = sec / 60
  return `${min < 10 ? min.toFixed(1).replace('.', ',') : Math.round(min)} мин`
}
