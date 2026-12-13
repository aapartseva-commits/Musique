import { useState } from 'react'
import { Anchor, Button, CloseButton, Group, Stack, Text } from '@mantine/core'
import { formatDuration } from '../lib/stats.js'

const COLLAPSED = 5

const details = (p) =>
  [
    p.genre || (p.source === 'manual' ? 'жанр не указан' : null),
    p.bpm ? `${p.bpm} BPM` : null,
    p.source === 'manual' && p.durationSec ? formatDuration(p.durationSec) : null,
  ]
    .filter(Boolean)
    .join(' · ')

// Список треков дня: сверху — добавленные вручную, ниже — из Яндекс Музыки,
// сгруппированные по треку с числом прослушиваний (времени внутри дня Яндекс не отдаёт).
// В свёрнутом виде — 5 самых частых.
export default function TrackList({ plays, onRemove }) {
  const [expanded, setExpanded] = useState(false)
  if (plays.length === 0) return <Text c="dimmed">Треков пока нет.</Text>

  const manual = plays.filter((p) => p.source === 'manual')
  const grouped = new Map()
  for (const p of plays) {
    if (p.source !== 'yandex') continue
    const g = grouped.get(p.key)
    if (g) g.count += 1
    else grouped.set(p.key, { ...p, count: 1 })
  }
  const yandex = [...grouped.values()].sort((a, b) => b.count - a.count)
  const visible = expanded ? yandex : yandex.slice(0, COLLAPSED)
  const canToggle = yandex.length > COLLAPSED

  return (
    <>
      {manual.length > 0 && (
        <>
          <Text size="xs" c="dimmed" fw={600} mt="md" className="track-group">
            Добавлены вручную
          </Text>
          <Stack gap={0} mt={4} className="track-list">
            {manual.map((p) => (
              <Group key={p.id} gap="sm" wrap="nowrap" align="baseline" py={8} className="track-row is-manual">
                <Stack gap={0} className="track-main">
                  <Text>
                    {p.artist} — {p.title}
                  </Text>
                  <Text size="sm" c="dimmed">
                    {details(p)}
                  </Text>
                </Stack>
                <Group gap={4} wrap="nowrap">
                  <Anchor href={p.url} target="_blank" rel="noreferrer" size="sm" c="sky.8">
                    {p.serviceLabel} ↗
                  </Anchor>
                  <CloseButton size="sm" c="red" onClick={() => onRemove(p.id)} aria-label="Удалить трек" />
                </Group>
              </Group>
            ))}
          </Stack>
        </>
      )}

      {yandex.length > 0 && (
        <>
          <Text size="xs" c="dimmed" fw={600} mt="md" className="track-group">
            Из Яндекс Музыки
          </Text>
          <Stack gap={0} mt={4} className="track-list">
            {visible.map((p) => (
              <Group key={p.key} gap="sm" wrap="nowrap" align="baseline" py={8} className="track-row">
                <Text c="dimmed" className="time">
                  ×{p.count}
                </Text>
                <Stack gap={0} className="track-main">
                  <Text>
                    {p.artist} — {p.title}
                  </Text>
                  <Text size="sm" c="dimmed">
                    {details(p)}
                  </Text>
                </Stack>
              </Group>
            ))}
          </Stack>
          {canToggle && (
            <Button variant="subtle" size="compact-sm" px={4} onClick={() => setExpanded((v) => !v)}>
              {expanded ? 'Свернуть' : `Показать все (${yandex.length})`}
            </Button>
          )}
        </>
      )}
    </>
  )
}
