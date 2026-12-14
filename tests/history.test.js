import { expect, test, vi } from 'vitest'
import { journalClient, isCurrentSession } from '../src/data/accounts.js'
import { saveHistoryDays } from '../src/data/journal.js'
import { testClient, testUser } from './supabase.js'

vi.mock('../src/data/accounts.js', () => ({
  journalClient: vi.fn(),
  isCurrentSession: vi.fn(),
}))

test('при PGRST202 обновляются только полученные дни, включая повторы и пустой день', async () => {
  const old = '2025-05-20'
  const repeated = '2025-06-10'
  const empty = '2025-06-11'
  const track = { track_id: '101', title: 'Утро', duration_sec: 180 }
  const days = [
    { day: repeated, plays: [track, track] },
    { day: empty, plays: [] },
  ]
  const oldPlay = { day: old, ordinal: 0, track_id: 'archived' }
  let storedPlays = [
    oldPlay,
    { day: repeated, ordinal: 0, track_id: 'stale' },
    { day: repeated, ordinal: 2, track_id: 'stale' },
    { day: empty, ordinal: 0, track_id: 'stale' },
  ]
  const requests = []
  const fetch = async (input, { method, body }) => {
    const url = new URL(input)
    const table = url.pathname.replace('/rest/v1/', '')
    const query = Object.fromEntries(url.searchParams)
    const payload = body ? JSON.parse(body) : undefined
    requests.push({ table, method, query, body: payload })
    if (table === 'rpc/replace_yandex_history') {
      return Response.json({ code: 'PGRST202', message: 'Function not found' }, { status: 404 })
    }
    if (table === 'yandex_plays' && method === 'POST') {
      storedPlays = storedPlays.filter((row) => !payload.some((play) =>
        play.day === row.day && play.ordinal === row.ordinal,
      )).concat(payload)
    }
    if (table === 'yandex_plays' && method === 'DELETE') {
      const removedDay = query.day.slice('eq.'.length)
      const firstRemoved = Number(query.ordinal.slice('gte.'.length))
      storedPlays = storedPlays.filter((row) => row.day !== removedDay || row.ordinal < firstRemoved)
    }
    return new Response(null, { status: 204 })
  }
  const identity = { user: testUser }
  journalClient.mockReturnValue(testClient(fetch))
  isCurrentSession.mockReturnValue(true)

  const result = await saveHistoryDays(identity, days, 'yandex-test')

  const owner = testUser.id
  expect(requests.map(({ method, table }) => [method, table])).toEqual([
    ['POST', 'rpc/replace_yandex_history'],
    ['POST', 'yandex_history_days'],
    ['POST', 'yandex_plays'],
    ['DELETE', 'yandex_plays'],
    ['DELETE', 'yandex_plays'],
    ['POST', 'yandex_sync_state'],
  ])
  expect(requests[0].body).toEqual({ p_user_id: owner, p_days: days, p_account_id: 'yandex-test' })
  expect(requests[1].body).toEqual([
    { user_id: owner, day: repeated },
    { user_id: owner, day: empty },
  ])
  expect(requests[2].body).toEqual([0, 1].map((ordinal) => ({
    ...track, user_id: owner, day: repeated, ordinal, id: `${repeated}-${ordinal}`,
  })))
  const touchedDays = requests.slice(3, 5).map(({ query }) => query)
  expect(touchedDays).toEqual([
    { user_id: `eq.${owner}`, day: `eq.${repeated}`, ordinal: 'gte.2' },
    { user_id: `eq.${owner}`, day: `eq.${empty}`, ordinal: 'gte.0' },
  ])
  expect(storedPlays.filter((row) => row.day === old)).toEqual([oldPlay])
  expect(storedPlays.filter((row) => row.day === repeated).map(({ track_id }) => track_id)).toEqual(['101', '101'])
  expect(storedPlays.some((row) => row.day === empty)).toBe(false)
  expect(requests[5].body).toEqual({
    user_id: owner, yandex_account_id: 'yandex-test', last_synced_at: result.lastSync,
  })
  expect(result.history[repeated].map(({ trackId }) => trackId)).toEqual(['101', '101'])
  expect(result.history[empty]).toEqual([])
})
