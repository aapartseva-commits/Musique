const API = 'https://api.deezer.com'

export default function deezerProxy() {
  return {
    name: 'musique-deezer-proxy',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/deezer', async (req, res) => {
        const send = (status, data) => {
          res.statusCode = status
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.setHeader('X-Content-Type-Options', 'nosniff')
          res.end(JSON.stringify(data))
        }

        const input = new URL(req.url, 'http://localhost')
        if (req.method !== 'GET' || !/^\/(search|(track|album)\/\d{1,15})$/.test(input.pathname)) {
          return send(404, { error: 'Запрос Deezer не найден' })
        }
        const target = new URL(input.pathname, API)
        if (input.pathname === '/search') {
          const q = input.searchParams.get('q')?.trim()
          if (!q || q.length > 250) return send(400, { error: 'Неверный поисковый запрос' })
          target.searchParams.set('q', q)
          target.searchParams.set('limit', '10')
        }

        try {
          const response = await fetch(target, {
            headers: { Accept: 'application/json' },
            redirect: 'error',
            signal: AbortSignal.timeout(5500),
          })
          const data = await response.json()
          if (!response.ok || !data || data.error) return send(502, { error: 'Deezer не вернул данные' })
          return send(200, data)
        } catch {
          return send(502, { error: 'Deezer недоступен' })
        }
      })
    },
  }
}
