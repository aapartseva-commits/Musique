// BPM треков из Deezer: Яндекс Музыка темп не отдаёт.
// Поиск по «исполнитель + название» → трек Deezer → bpm. Результат кэшируется в md.bpmCache (0 = не найден).
// В Deezer уходят только исполнитель и название трека.
import { jsonp } from './trackMeta.js'
import { KEYS, getStored, setStored, EMPTY_OBJ } from './storage.js'

const GAP_MS = 150 // не чаще ~7 запросов в секунду (лимит Deezer — 50 за 5 с)
const queue = []
const inQueue = new Set()
let running = false

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const clean = (s) => (s || '').replace(/["\\]/g, '').trim()
const norm = (s) => (s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const MAX_CANDIDATES = 5

const search = async (q) => (await jsonp(`https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=10`))?.data || []

// Строгий запрос не находит названия с запятыми — тогда обычный поиск «исполнитель название».
// У части треков в Deezer bpm = 0, поэтому проверяются несколько версий того же трека
// (тот же исполнитель, название начинается так же) — берётся первая с BPM.
async function lookup({ artist, title }) {
  const mainArtist = clean(artist).split(',')[0]
  let found = await search(`artist:"${mainArtist}" track:"${clean(title)}"`)
  if (!found.length) {
    await sleep(GAP_MS)
    found = await search(`${mainArtist} ${clean(title)}`)
  }
  const a = norm(mainArtist)
  const t = norm(title)
  const matches = found
    .filter((x) => norm(x.artist?.name).includes(a) || a.includes(norm(x.artist?.name)))
    .filter((x) => norm(x.title).startsWith(t) || norm(x.title).includes(t))
    .slice(0, MAX_CANDIDATES)
  for (const m of matches) {
    await sleep(GAP_MS)
    const track = await jsonp(`https://api.deezer.com/track/${m.id}`)
    if (track?.bpm) return Math.round(track.bpm)
  }
  return 0
}

async function run() {
  if (running) return
  running = true
  while (queue.length) {
    const t = queue.shift()
    let bpm = 0
    try {
      bpm = await lookup(t)
    } catch {
      bpm = null // ошибка сети — не кэшируем, попробуем в другой раз
    }
    inQueue.delete(t.trackId)
    if (bpm !== null) setStored(KEYS.bpmCache, (prev) => ({ ...prev, [t.trackId]: bpm }), EMPTY_OBJ)
    await sleep(GAP_MS)
  }
  running = false
}

// BPM одного трека сразу (для автозаполнения формы). Берётся из кэша, иначе ищется и кэшируется.
// Возвращает число или null, если не найден.
export async function bpmFor({ trackId, artist, title }) {
  const cache = getStored(KEYS.bpmCache, EMPTY_OBJ)
  if (trackId && trackId in cache) return cache[trackId] || null
  const bpm = await lookup({ artist, title })
  if (trackId) setStored(KEYS.bpmCache, (prev) => ({ ...prev, [trackId]: bpm }), EMPTY_OBJ)
  return bpm || null
}

// Поставить в очередь треки, для которых BPM ещё не искали.
export function ensureBpm(tracks) {
  const cache = getStored(KEYS.bpmCache, EMPTY_OBJ)
  for (const t of tracks) {
    if (!t.trackId || !t.artist || !t.title) continue
    if (t.trackId in cache || inQueue.has(t.trackId)) continue
    inQueue.add(t.trackId)
    queue.push(t)
  }
  run()
}
