import { useEffect, useMemo } from 'react'
import { ActionIcon, Button, Group, Paper, Text, Title } from '@mantine/core'
import { confirmDelete } from '../lib/confirm.js'
import { KEYS, useStored, EMPTY_ARR, EMPTY_OBJ } from '../lib/storage.js'
import { formatDayLong, formatDayShort, shiftKey, todayKey } from '../lib/date.js'
import { getDayPlays, summarizeDay, formatMinutes } from '../lib/stats.js'
import { isBeforeHistory } from '../lib/history.js'
import { ensureBpm } from '../lib/bpm.js'
import { navigate } from '../hooks/useHashRoute.js'
import SongOfDay from '../components/SongOfDay.jsx'
import PlaysChart from '../components/PlaysChart.jsx'
import SummaryBadges from '../components/SummaryBadges.jsx'
import TrackList from '../components/TrackList.jsx'
import AddTrackForm from '../components/AddTrackForm.jsx'
import DayNote from '../components/DayNote.jsx'

export default function Day({ date, banner }) {
  const [history] = useStored(KEYS.history, EMPTY_OBJ)
  const [historyStart] = useStored(KEYS.historyStart, null)
  const [manual, setManual] = useStored(KEYS.manualTracks, EMPTY_ARR)
  const [songChoice, setSongChoice] = useStored(KEYS.songOfDay, EMPTY_OBJ)
  const [bpmCache] = useStored(KEYS.bpmCache, EMPTY_OBJ)

  const plays = useMemo(() => getDayPlays(date, history, manual, bpmCache), [date, history, manual, bpmCache])
  const summary = useMemo(() => summarizeDay(plays, songChoice[date]), [plays, songChoice, date])

  // Темп: BPM треков из Яндекс Музыки ищется в Deezer и кэшируется.
  const yandexTracks = useMemo(() => {
    const seen = new Map()
    for (const p of plays) if (p.source === 'yandex' && !seen.has(p.trackId)) seen.set(p.trackId, p)
    return [...seen.values()]
  }, [plays])
  useEffect(() => {
    ensureBpm(yandexTracks)
  }, [yandexTracks])
  const tempoState = yandexTracks.some((t) => !(t.trackId in bpmCache)) ? 'pending' : summary.tempo ? 'ready' : 'none'

  const today = todayKey()
  const isToday = date >= today
  const noData = isBeforeHistory(date, historyStart)

  const chooseSong = (key) =>
    setSongChoice((prev) => {
      const next = { ...prev }
      if (key) next[date] = key
      else delete next[date]
      return next
    })

  const removeTrack = async (id) => {
    const track = manual.find((t) => t.id === id)
    if (track && (await confirmDelete(`Удалить трек «${track.artist} — ${track.title}»?`))) {
      setManual((prev) => prev.filter((t) => t.id !== id))
      // Если этот трек был выбран песней дня и других его прослушиваний нет — снять выбор.
      const key = plays.find((p) => p.id === id)?.key
      if (key && songChoice[date] === key && !plays.some((p) => p.id !== id && p.key === key)) chooseSong(null)
    }
  }

  return (
    <main className="page">
      {banner}
      <header className="day-header">
        <Group justify="space-between">
          <Button variant="subtle" px="xs" onClick={() => navigate(`#/calendar/${date.slice(0, 7)}`)}>
            ← Календарь
          </Button>
          {!isToday && (
            <Button variant="default" onClick={() => navigate(`#/day/${today}`)}>
              Сегодня
            </Button>
          )}
        </Group>
        <Group justify="space-between" wrap="nowrap" mt={4}>
          <ActionIcon
            variant="default"
            onClick={() => navigate(`#/day/${shiftKey(date, -1)}`)}
            aria-label="Предыдущий день"
          >
            ‹
          </ActionIcon>
          <Title order={1} className="day-title">
            {formatDayLong(date)}
          </Title>
          <ActionIcon
            variant="default"
            disabled={isToday}
            onClick={() => navigate(`#/day/${shiftKey(date, 1)}`)}
            aria-label="Следующий день"
          >
            ›
          </ActionIcon>
        </Group>
      </header>

      <div className="day-grid" key={date}>
        <Paper component="section" withBorder className="card area-summary">
          <Title order={2} size="h3" mb="sm">
            Итоги дня
          </Title>
          {plays.length > 0 ? (
            <>
              <SongOfDay summary={summary} onChoose={chooseSong} />
              <Title order={3} size="h6" mt="md" mb="xs">
                Сколько раз звучали треки
                {summary.totalSec > 0 && (
                  <Text span c="dimmed" fw={400} inherit>
                    {' '}
                    · всего {formatMinutes(summary.totalSec)}
                  </Text>
                )}
              </Title>
              <PlaysChart trackPlays={summary.trackPlays} />
              <SummaryBadges genre={summary.genre} tempo={summary.tempo} tempoState={tempoState} />
            </>
          ) : noData ? (
            <Text c="dimmed">
              История прослушиваний за этот день недоступна — она начинается с {formatDayShort(historyStart)}.
            </Text>
          ) : (
            <Text c="dimmed">{isToday ? 'Сегодня музыку ещё не слушали.' : 'В этот день музыку не слушали.'}</Text>
          )}
        </Paper>

        <section className="area-note">
          <DayNote date={date} />
        </section>

        <Paper component="section" withBorder className="card area-tracks">
          <Title order={2} size="h3" mb="sm">
            Треки дня
          </Title>
          <AddTrackForm date={date} onAdd={(t) => setManual((prev) => [...prev, t])} />
          <TrackList plays={plays} onRemove={removeTrack} />
        </Paper>
      </div>
    </main>
  )
}
