import { useEffect, useMemo, useState } from 'react'
import { ActionIcon, Button, Group, Paper, Text, Title } from '@mantine/core'
import { confirmDelete } from '../lib/confirm.js'
import { useDayJournal } from '../data/journal.js'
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
  const { history, historyStart, manual, bpmCache, chosenSong, chooseSong, addManualTrack, removeManualTrack } = useDayJournal(date)

  const plays = useMemo(() => getDayPlays(date, history, manual, bpmCache), [date, history, manual, bpmCache])
  const summary = useMemo(() => summarizeDay(plays, chosenSong), [plays, chosenSong])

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

  const [mutation, setMutation] = useState(null)
  const [failed, setFailed] = useState(null)
  const run = async (kind, action) => {
    setMutation(kind)
    setFailed(null)
    try {
      await action()
    } catch {
      setFailed({ kind, action })
    } finally {
      setMutation(null)
    }
  }

  const removeTrack = async (id) => {
    const track = manual.find((t) => t.id === id)
    if (mutation || !track || !await confirmDelete(`Удалить трек «${track.artist} — ${track.title}»?`)) return
    await run('трек', () => removeManualTrack(id))
  }
  const choose = (key) => {
    if (!mutation) return run('выбор песни дня', () => chooseSong(key))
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

      {failed && (
        <Group mb="sm" role="alert">
          <Text size="sm" c="red">Не удалось сохранить изменение ({failed.kind}).</Text>
          <Button variant="subtle" size="compact-sm" onClick={() => run(failed.kind, failed.action)}>Повторить</Button>
        </Group>
      )}
      <div className="day-grid" key={date}>
        <Paper component="section" withBorder className="card area-summary">
          <Title order={2} size="h3" mb="sm">
            Итоги дня
          </Title>
          {plays.length > 0 ? (
            <>
              <SongOfDay summary={summary} onChoose={choose} busy={Boolean(mutation)} />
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
          <AddTrackForm date={date} onAdd={addManualTrack} />
          <TrackList plays={plays} onRemove={removeTrack} />
        </Paper>
      </div>
    </main>
  )
}
