// Данные трека по ссылке из публичных интерфейсов стриминговых сервисов.
// Запросы уходят только когда пользователь вводит ссылку; передаётся только ссылка или ID трека.
// fetchTrackMeta(link) → { meta: { artist?, title?, durationSec?, genre?, bpm? }, note } — поля, которые удалось узнать.

import { genreName } from './genres.js'
import { bpmFor } from './bpm.js'

const TIMEOUT_MS = 6000

// Жанры Deezer приходят на языке браузера (английском или русском) — приводим к названиям каталога.
const GENRE_RU = {
  'Электронная музыка': 'Электроника',
  'Рэп/Хип-хоп': 'Хип-хоп',
  'Классическая музыка': 'Классика',
  'Альтернативная музыка': 'Альтернатива',
  Поп: 'Поп',
  Рок: 'Рок',
  Джаз: 'Джаз',
  Метал: 'Метал',
  Pop: 'Поп',
  Rock: 'Рок',
  Alternative: 'Альтернатива',
  'Indie Rock': 'Инди-рок',
  Electro: 'Электроника',
  Electronic: 'Электроника',
  Dance: 'Электроника',
  'Rap/Hip Hop': 'Хип-хоп',
  'Hip-Hop': 'Хип-хоп',
  Jazz: 'Джаз',
  Classical: 'Классика',
  Metal: 'Метал',
  'R&B': 'R&B',
  Soul: 'Соул',
  Reggae: 'Регги',
  Blues: 'Блюз',
  Country: 'Кантри',
  Chill: 'Lo-fi',
  'Films/Games': 'Саундтреки',
}
const ruGenre = (g) => (g ? GENRE_RU[g] || g : undefined)

function withTimeout(promise) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS)),
  ])
}

async function getJson(url) {
  const res = await withTimeout(fetch(url))
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

// Deezer не разрешает обычные запросы со сторонних сайтов, но поддерживает JSONP.
let jsonpSeq = 0
export function jsonp(url) {
  return withTimeout(
    new Promise((resolve, reject) => {
      const name = `__mdJsonp${Date.now()}_${jsonpSeq++}`
      const script = document.createElement('script')
      const cleanup = () => {
        delete window[name]
        script.remove()
      }
      window[name] = (data) => {
        cleanup()
        resolve(data)
      }
      script.onerror = () => {
        cleanup()
        reject(new Error('jsonp'))
      }
      script.src = `${url}${url.includes('?') ? '&' : '?'}output=jsonp&callback=${name}`
      document.head.append(script)
    }),
  )
}

// «Исполнитель - Название» → { artist, title }
function splitDash(text) {
  const m = /^(.+?)\s+[-–—]\s+(.+)$/.exec(text || '')
  return m ? { artist: m[1].trim(), title: m[2].trim() } : null
}
const cleanYoutubeTitle = (t) => t.replace(/\s*[([](official|lyric|audio|video|music video|4k|hd|remaster)[^)\]]*[)\]]/gi, '').trim()

// Автозаполнение недоступно по понятной причине — показываем её вместо общей ошибки.
class NoAutofill extends Error {}

const FETCHERS = {
  async deezer({ id }) {
    const t = await jsonp(`https://api.deezer.com/track/${id}`)
    if (!t || t.error) throw new Error('not found')
    let genre
    try {
      const album = await jsonp(`https://api.deezer.com/album/${t.album.id}`)
      genre = ruGenre(album?.genres?.data?.[0]?.name)
    } catch {
      // жанр не обязателен
    }
    return {
      artist: t.artist?.name,
      title: t.title,
      durationSec: t.duration || undefined,
      genre,
      bpm: t.bpm ? Math.round(t.bpm) : undefined,
    }
  },
  // Яндекс Музыка — через локальный посредник с токеном пользователя (только при npm run dev).
  // BPM Яндекс не отдаёт — ищем в Deezer по исполнителю и названию.
  async yandex({ id }) {
    let res
    try {
      res = await fetch(`/api/ym/track?id=${encodeURIComponent(id)}`)
    } catch {
      throw new NoAutofill('Посредник Яндекс Музыки не отвечает — запустите приложение через npm run dev или заполните поля сами.')
    }
    if (res.status === 401) throw new NoAutofill('Яндекс Музыка не подключена — подключите её в «Настройках» или заполните поля сами.')
    if (!res.ok) throw new Error('not found')
    const { track: t } = await res.json()
    let bpm
    try {
      bpm = (await bpmFor({ trackId: t.trackId, artist: t.artist, title: t.title })) || undefined
    } catch {
      // BPM необязателен
    }
    return {
      artist: t.artist,
      title: t.title,
      durationSec: t.durationSec || undefined,
      genre: genreName(t.genreCode, t.genreTitle ? { [t.genreCode]: t.genreTitle } : {}) || undefined,
      bpm,
    }
  },
  async apple({ id }) {
    const data = await getJson(`https://itunes.apple.com/lookup?id=${id}&country=ru`)
    const r = data.results?.find((x) => x.kind === 'song') || data.results?.[0]
    if (!r) throw new Error('not found')
    return {
      artist: r.artistName,
      title: r.trackName,
      durationSec: r.trackTimeMillis ? Math.round(r.trackTimeMillis / 1000) : undefined,
      genre: r.primaryGenreName,
    }
  },
  async youtube({ url }) {
    const d = await getJson(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`)
    const split = splitDash(cleanYoutubeTitle(d.title || ''))
    if (split) return split
    return { title: cleanYoutubeTitle(d.title || ''), artist: (d.author_name || '').replace(/\s*-\s*Topic$/i, '') || undefined }
  },
  async soundcloud({ url }) {
    const d = await getJson(`https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(url)}`)
    const m = /^(.+)\s+by\s+(.+)$/.exec(d.title || '')
    return m ? { title: m[1].trim(), artist: m[2].trim() } : { title: d.title, artist: d.author_name }
  },
  async spotify({ url }) {
    const d = await getJson(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`)
    return { title: d.title }
  },
}

const NO_AUTOFILL = {
  vk: 'VK Музыка не отдаёт данные трека — заполните поля сами.',
  zvuk: 'Звук не отдаёт данные трека — заполните поля сами.',
}

export const canAutofill = (service) => Boolean(FETCHERS[service])

export async function fetchTrackMeta(link) {
  if (!FETCHERS[link.service]) return { meta: {}, note: NO_AUTOFILL[link.service] || 'Заполните поля сами.' }
  let raw
  try {
    raw = await FETCHERS[link.service](link)
  } catch (e) {
    if (e instanceof NoAutofill) return { meta: {}, note: e.message }
    throw e
  }
  const meta = Object.fromEntries(Object.entries(raw).filter(([, v]) => v !== undefined && v !== null && v !== ''))
  return { meta, note: null }
}
