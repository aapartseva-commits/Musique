import { Paper, SimpleGrid, Text } from '@mantine/core'

// tempoState: 'ready' | 'pending' (BPM ещё ищется в Deezer) | 'none' (не найден ни у одного трека)
export default function SummaryBadges({ genre, tempo, tempoState = 'ready' }) {
  const tempoText = tempo || (tempoState === 'pending' ? '…' : '—')
  return (
    <SimpleGrid cols={2} spacing="sm" mt="sm">
      <Paper withBorder p="sm">
        <Text size="xs" c="dimmed">
          Жанр
        </Text>
        <Text fw={700}>{genre || '—'}</Text>
      </Paper>
      <Paper withBorder p="sm">
        <Text size="xs" c="dimmed">
          Темп
        </Text>
        <Text fw={700}>{tempoText}</Text>
        {!tempo && tempoState === 'pending' && (
          <Text size="xs" c="dimmed">
            ищу BPM в Deezer
          </Text>
        )}
        {!tempo && tempoState === 'none' && (
          <Text size="xs" c="dimmed">
            BPM не найден
          </Text>
        )}
      </Paper>
    </SimpleGrid>
  )
}
