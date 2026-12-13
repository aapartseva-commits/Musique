// Посредник Яндекс Музыки — работает ТОЛЬКО внутри сервера разработки Vite (npm run dev), только на localhost.
// Неофициальный интерфейс (api.music.yandex.ru, запасной — api.music.yandex.net): может перестать работать в любой момент.
//
// Токен:
// - приходит со страницы подключения #/yandex и хранится только в памяти этого процесса;
// - не пишется в файлы и логи, не возвращается в ответах;
// - переживает перезапуски Vite внутри процесса (правка vite.config, посредника, lock-файла) — состояние лежит в globalThis;
// - стирается через DELETE /api/ym/token или полную остановку npm run dev.
//
// Маршруты:
//   GET    /api/ym/status   — подключено ли, логин
//   POST   /api/ym/token    — подключить (проверка через account/status)
//   GET    /api/ym/track?id — данные одного трека (для автозаполнения формы по ссылке)
//   DELETE /api/ym/token    — отключить
//   GET    /api/ym/history  — история прослушиваний по дням (последние ~10 дней), каждое прослушивание отдельно
//   GET    /api/ym/genres   — словарь «код жанра → название по-русски»
//   GET    /api/ym/probe    — сводка, что отдаёт аккаунт (диагностика)

const HOSTS = ['https://api.music.yandex.ru', 'https://api.music.yandex.net']
const HEADERS = { 'X-Yandex-Music-Client': 'YandexMusicAndroid/24023621', Accept: 'application/json' }
const TIMEOUT_MS = 15000

// Состояние в памяти процесса Node. Vite при перезапуске сервера заново загружает этот модуль,
// поэтому обычные переменные модуля обнулялись бы и токен «слетал». globalThis живёт, пока жив процесс.
const S = (globalThis[Symbol.for('musique.yandexProxy')] ??= {
  token: null,
  account: null, // { uid, login, hasPlus }
  genresCache: null,
  startedAt: new Date().toISOString(),
  restarts: -1,
})
S.restarts += 1
S.connectionAttempt ??= 0

const isCurrentConnection = ({ token, account }) => S.token === token && S.account === account

async function request(host, path, token) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(`${host}${path}`, {
      headers: { ...HEADERS, Authorization: `OAuth ${token}` },
      signal: ctrl.signal,
    })
    let body = null
    try {
      body = await res.json()
    } catch {
      // ответ не JSON
    }
    const message = body?.error?.message
    return {
      status: res.status,
      ok: res.ok,
      result: body?.result ?? null,
      message: typeof message === 'string' ? message.replaceAll(token, '[скрыто]') : null,
    }
  } catch (e) {
    return { status: 0, ok: false, result: null, error: e.name === 'AbortError' ? 'таймаут' : 'сеть недоступна' }
  } finally {
    clearTimeout(timer)
  }
}

// Сначала основной хост, при ошибке — запасной.
async function ym(path, token) {
  let last = null
  for (const host of HOSTS) {
    last = await request(host, path, token)
    if (last.ok) return last
  }
  return last
}

const trackOf = (m) =>
  m && {
    trackId: String(m.id ?? m.realId),
    title: m.title ?? null,
    artist: (m.artists || []).map((a) => a.name).filter(Boolean).join(', ') || null,
    genreCode: m.albums?.[0]?.genre ?? null,
    durationSec: m.durationMs ? Math.round(m.durationMs / 1000) : null,
  }

async function history({ token }) {
  const r = await ym('/music-history?fullModelsCount=200', token)
  if (!r.ok) throw new Error(r.message || r.error || `Яндекс ответил ${r.status}`)
  const tabs = r.result?.historyTabs || []

  // Собираем прослушивания; где нет fullModel — запоминаем trackId для дозапроса.
  const known = new Map()
  const days = tabs.map((tab) => ({
    date: tab.date,
    plays: (tab.items || []).flatMap((item) =>
      (item.tracks || []).map((t) => {
        const id = String(t.data?.itemId?.trackId ?? t.data?.fullModel?.id ?? '')
        if (t.data?.fullModel) known.set(id, trackOf(t.data.fullModel))
        return { trackId: id, context: item.context?.type ?? null }
      }),
    ),
  }))

  const missing = [...new Set(days.flatMap((d) => d.plays.map((p) => p.trackId)))].filter((id) => id && !known.has(id))
  for (let i = 0; i < missing.length; i += 100) {
    const batch = missing.slice(i, i + 100)
    const tr = await ym(`/tracks?track-ids=${batch.join(',')}`, token)
    if (tr.ok && Array.isArray(tr.result)) for (const m of tr.result) known.set(String(m.id), trackOf(m))
  }

  return {
    days: days.map((d) => ({
      date: d.date,
      plays: d.plays
        .filter((p) => p.trackId)
        .map((p) => ({ ...(known.get(p.trackId) || { trackId: p.trackId }), context: p.context })),
    })),
  }
}

async function genres(connection) {
  if (isCurrentConnection(connection) && S.genresCache) return S.genresCache
  const r = await ym('/genres', connection.token)
  const map = {}
  const walk = (list) => {
    for (const g of list || []) {
      const title = g.titles?.ru?.title || g.title
      if (g.id && title) map[g.id] = title
      walk(g.subGenres)
    }
  }
  if (r.ok) walk(r.result)
  if (r.ok && isCurrentConnection(connection)) S.genresCache = map
  return map
}

async function probe({ token, account }) {
  const uid = account.uid
  const checks = []
  const add = (name, path, r, summary) => checks.push({ name, path, status: r.status, ok: r.ok, error: r.error || r.message, ...summary })

  const likes = await ym(`/users/${uid}/likes/tracks`, token)
  add('Лайки (треки)', '/users/…/likes/tracks', likes, { count: likes.result?.library?.tracks?.length ?? 0 })
  const h = await ym('/music-history?fullModelsCount=5', token)
  const tabs = h.result?.historyTabs || []
  add('История прослушиваний', '/music-history?fullModelsCount=…', h, {
    count: tabs.reduce((s, t) => s + (t.items || []).reduce((a, i) => a + (i.tracks || []).length, 0), 0),
    dates: tabs.slice(0, 4).map((t) => `${t.date}: ${(t.items || []).reduce((a, i) => a + (i.tracks || []).length, 0)}`),
  })
  const g = await ym('/genres', token)
  add('Жанры', '/genres', g, { count: Array.isArray(g.result) ? g.result.length : 0 })

  const verdict = h.ok && tabs.length
    ? `История доступна: ${tabs.length} дн., только даты (без времени внутри дня).`
    : 'История прослушиваний не получена.'
  return { checks, verdict }
}

function readJson(req) {
  return new Promise((resolve) => {
    let raw = ''
    req.on('data', (c) => {
      raw += c
      if (raw.length > 10000) req.destroy()
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(raw || '{}'))
      } catch {
        resolve({})
      }
    })
  })
}

const send = (res, code, data) => {
  res.statusCode = code
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(data))
}

export default function yandexProxy() {
  return {
    name: 'musique-yandex-proxy',
    apply: 'serve', // только для npm run dev, в сборку не попадает
    configureServer(server) {
      server.middlewares.use('/api/ym', async (req, res) => {
        // Только запросы с этого компьютера.
        const ip = req.socket.remoteAddress || ''
        if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(ip)) return send(res, 403, { error: 'Только localhost' })

        const path = req.url.split('?')[0]
        const connected = Boolean(S.token && S.account)
        try {
          if (path === '/status' && req.method === 'GET') {
            return send(res, 200, { connected, login: S.account?.login ?? null, hasPlus: S.account?.hasPlus ?? null, serverRestarts: S.restarts })
          }
          if (path === '/token' && req.method === 'POST') {
            const attempt = ++S.connectionAttempt
            const { token: t } = await readJson(req)
            if (typeof t !== 'string' || !/^[\w.-]{20,200}$/.test(t.trim())) return send(res, 400, { error: 'Токен выглядит неправильно' })
            // Проверяем отдельно: остальные запросы продолжают работать с подтверждённым подключением.
            if (attempt !== S.connectionAttempt) return send(res, 409, { error: 'Подключение уже изменилось' })
            const candidate = t.trim()
            const r = await ym('/account/status', candidate)
            if (attempt !== S.connectionAttempt) return send(res, 409, { error: 'Подключение уже изменилось' })
            const acc = r.result?.account
            if (!r.ok || !acc?.uid) {
              const why = r.status === 401 ? 'токен не подходит или устарел' : r.status === 403 ? 'Яндекс отклонил запрос (403)' : r.error || `ошибка ${r.status}`
              return send(res, 400, { error: `Не удалось подключиться: ${why}` })
            }
            S.token = candidate
            S.account = { uid: acc.uid, login: acc.login ?? null, hasPlus: Boolean(r.result?.plus?.hasPlus) }
            S.genresCache = null
            return send(res, 200, { connected: true, login: S.account.login, hasPlus: S.account.hasPlus })
          }
          if (path === '/token' && req.method === 'DELETE') {
            S.connectionAttempt++
            S.token = null
            S.account = null
            S.genresCache = null
            return send(res, 200, { connected: false })
          }
          if (!connected) return send(res, 401, { error: 'Яндекс Музыка не подключена' })
          const connection = { token: S.token, account: S.account }
          const sendCurrent = (data) => isCurrentConnection(connection)
            ? send(res, 200, data)
            : send(res, 409, { error: 'Подключение Яндекс Музыки изменилось. Повторите запрос.' })
          if (path === '/history' && req.method === 'GET') return sendCurrent(await history(connection))
          if (path === '/genres' && req.method === 'GET') return sendCurrent({ genres: await genres(connection) })
          if (path === '/probe' && req.method === 'GET') return sendCurrent(await probe(connection))
          if (path === '/track' && req.method === 'GET') {
            const id = new URL(req.url, 'http://localhost').searchParams.get('id') || ''
            if (!/^\d{1,15}$/.test(id)) return send(res, 400, { error: 'Неверный ID трека' })
            const r = await ym(`/tracks?track-ids=${id}`, connection.token)
            const t = r.ok && Array.isArray(r.result) ? trackOf(r.result[0]) : null
            if (!t?.title) return send(res, 404, { error: 'Трек не найден' })
            const g = t.genreCode ? (await genres(connection))[t.genreCode] : null
            return sendCurrent({ track: { ...t, genreTitle: g ?? null } })
          }
          return send(res, 404, { error: 'Нет такого запроса' })
        } catch (e) {
          return send(res, 502, { error: e.message || 'Ошибка Яндекс Музыки' })
        }
      })
    },
  }
}
