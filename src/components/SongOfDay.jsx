import { Button, Select, Stack, Text } from '@mantine/core'
import { plural } from '../lib/format.js'
import { formatMinutes } from '../lib/stats.js'

export default function SongOfDay({ summary, onChoose, busy }) {
  const { song, autoSong, isChosen, candidates } = summary
  if (!song) return null

  return (
    <Stack gap={4} className="song-of-day">
      <Text size="sm" c="dimmed">
        <span className="song-mark" aria-hidden="true" />
        Песня дня {isChosen ? '· выбрана вами' : '· чаще всего'}
      </Text>
      <Text className="song-title" fw={700}>
        {song.artist} — {song.title}
      </Text>
      <Text c="dimmed">
        {song.count} {plural(song.count, ['прослушивание', 'прослушивания', 'прослушиваний'])}
        {song.totalSec > 0 && ` · ${formatMinutes(song.totalSec)}`}
      </Text>
      {candidates.length > 1 && (
        <Select
          mt="xs"
          disabled={busy}
          label="Заменить:"
          allowDeselect={false}
          data={candidates.map((c) => ({ value: c.key, label: `${c.artist} — ${c.title} (×${c.count})` }))}
          value={song.key}
          onChange={(value) => value && onChoose(value === autoSong.key ? null : value)}
        />
      )}
      {isChosen && (
        <Button variant="subtle" size="compact-sm" w="fit-content" px={4} disabled={busy} onClick={() => onChoose(null)}>
          Вернуть автоматический выбор
        </Button>
      )}
    </Stack>
  )
}
