import { useMemo } from 'react'
import { ActionIcon, Badge, Button, Group, Text, Title, UnstyledButton } from '@mantine/core'
import { KEYS, useStored, EMPTY_ARR, EMPTY_OBJ } from '../lib/storage.js'
import { currentMonth, formatMonth, toKey, todayKey } from '../lib/date.js'
import { getDayPlays, summarizeDay } from '../lib/stats.js'
import { isBeforeHistory } from '../lib/history.js'
import { shortGenre } from '../lib/format.js'
import { navigate } from '../hooks/useHashRoute.js'
import AccountMenu from '../components/AccountMenu.jsx'

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const pad = (n) => String(n).padStart(2, '0')
const monthHash = (y, m) => {
  const d = new Date(y, m, 1)
  return `#/calendar/${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

export default function Calendar({ year, month, account, banner }) {
  const [history] = useStored(KEYS.history, EMPTY_OBJ)
  const [manual] = useStored(KEYS.manualTracks, EMPTY_ARR)
  const [notes] = useStored(KEYS.notes, EMPTY_OBJ)
  const [mediaCounts] = useStored(KEYS.mediaCounts, EMPTY_OBJ)
  const [historyStart] = useStored(KEYS.historyStart, null)

  const today = todayKey()
  const { year: y, month: m } = year != null ? { year, month } : currentMonth()

  const cells = useMemo(() => {
    const first = new Date(y, m, 1)
    const offset = (first.getDay() + 6) % 7
    const daysInMonth = new Date(y, m + 1, 0).getDate()
    const list = Array.from({ length: offset }, (_, i) => ({ empty: true, id: `e${i}` }))
    for (let d = 1; d <= daysInMonth; d++) {
      const key = toKey(new Date(y, m, d))
      const plays = getDayPlays(key, history, manual)
      const { genre } = summarizeDay(plays)
      const counts = mediaCounts[key] || {}
      const hasNote = Boolean(notes[key]?.trim()) || counts.photos > 0 || counts.voice > 0
      list.push({
        id: key,
        key,
        day: d,
        genre,
        hasNote,
        hasMusic: plays.length > 0,
        noData: isBeforeHistory(key, historyStart),
        future: key > today,
      })
    }
    return list
  }, [y, m, history, manual, notes, mediaCounts, historyStart, today])

  return (
    <main className="page page-calendar">
      {banner}
      {/* Шапка: «Настройки» слева, название по центру, «Аккаунт» справа */}
      <header className="topbar">
        <Button variant="subtle" px="xs" className="topbar-settings" onClick={() => navigate('#/settings')}>
          Настройки
        </Button>
        <Title order={1} className="topbar-title">
          Musique
        </Title>
        <AccountMenu className="topbar-account" {...account} />
      </header>

      <Group justify="space-between" wrap="nowrap" className="month-nav">
        <ActionIcon
          variant="default"
          onClick={() => navigate(monthHash(y, m - 1))}
          aria-label="Предыдущий месяц"
        >
          ‹
        </ActionIcon>
        <Title order={2} size="h3">
          {formatMonth(y, m)}
        </Title>
        <ActionIcon
          variant="default"
          onClick={() => navigate(monthHash(y, m + 1))}
          aria-label="Следующий месяц"
        >
          ›
        </ActionIcon>
      </Group>

      <div className="calendar">
        {WEEKDAYS.map((w) => (
          <Text key={w} size="sm" c="dimmed" ta="center" className="weekday">
            {w}
          </Text>
        ))}
        {cells.map((c) =>
          c.empty ? (
            <div key={c.id} />
          ) : (
            <UnstyledButton
              key={c.id}
              className={[
                'day-cell',
                c.noData ? 'is-nodata' : !c.hasMusic && !c.hasNote ? 'is-muted' : '',
                c.key === today ? 'is-today' : '',
              ].join(' ')}
              disabled={c.future}
              title={c.noData ? 'История за этот день недоступна' : undefined}
              onClick={() => navigate(`#/day/${c.key}`)}
            >
              <span className="day-num">
                {c.day}
                {c.hasNote && (
                  <span className="note-mark" title="Есть заметка или фото">
                    📝
                  </span>
                )}
              </span>
              {c.genre && (
                <Badge size="xs" variant="light" className="genre-tag" title={c.genre}>
                  <span className="full">{c.genre}</span>
                  <span className="short">{shortGenre(c.genre)}</span>
                </Badge>
              )}
            </UnstyledButton>
          ),
        )}
      </div>

      <div className="calendar-footer">
        <Button variant="default" onClick={() => navigate(`#/day/${today}`)}>
          Сегодня
        </Button>
      </div>
    </main>
  )
}
