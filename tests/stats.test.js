import { expect, test } from 'vitest'
import { getDayPlays, summarizeDay } from '../src/lib/stats.js'

test('повторы Яндекса входят в итоги, а ручной трек доступен для выбора песни дня', () => {
  const day = '2025-06-10'
  const history = {
    [day]: [
      { id: '1', trackId: '101', title: 'Утро', durationSec: 180 },
      { id: '2', trackId: '101', title: 'Утро', durationSec: 180 },
      { id: '3', trackId: '102', title: 'Вечер', durationSec: 240 },
    ],
  }
  const manual = [
    { id: 'm-1', date: day, service: 'deezer', serviceId: '201', title: 'Ночь', durationSec: 300 },
  ]

  const plays = getDayPlays(day, history, manual)
  const automatic = summarizeDay(plays)
  const chosen = summarizeDay(plays, 'deezer:201')

  expect(automatic.autoSong).toMatchObject({ key: 'ya:101', count: 2 })
  expect(automatic.song).toEqual(automatic.autoSong)
  expect(automatic.playsCount).toBe(3)
  expect(automatic.totalSec).toBe(600)
  expect(automatic.trackPlays.map(({ key, count }) => [key, count])).toEqual([
    ['ya:101', 2], ['ya:102', 1],
  ])
  expect(chosen.song).toMatchObject({ key: 'deezer:201', title: 'Ночь' })
  expect(chosen.isChosen).toBe(true)
  expect(chosen.totalSec).toBe(600)
  expect(chosen.trackPlays).toEqual(automatic.trackPlays)
})
