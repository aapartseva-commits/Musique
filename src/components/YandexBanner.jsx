import { Button, Group, Loader, Paper, Text } from '@mantine/core'
import { navigate } from '../hooks/useHashRoute.js'

// Состояние синхронизации с Яндекс Музыкой над экранами календаря и дня.
// sync: { state: 'checking' | 'syncing' | 'ok' | 'offline' | 'error', message? }
export default function YandexBanner({ sync }) {
  if (!sync || sync.state === 'ok' || sync.state === 'checking') return null

  if (sync.state === 'syncing') {
    return (
      <Group gap={6} className="ym-banner" justify="center">
        <Loader size="xs" />
        <Text size="sm" c="dimmed">
          Загружаю историю из Яндекс Музыки…
        </Text>
      </Group>
    )
  }

  return (
    <Paper withBorder className="ym-banner ym-banner-warn">
      <Group justify="space-between" gap="sm" wrap="wrap">
        <Text size="sm">
          {sync.state === 'offline'
            ? 'Яндекс Музыка не подключена — показаны сохранённые данные.'
            : `Не удалось обновить историю: ${sync.message}. Показаны сохранённые данные.`}
        </Text>
        <Button size="compact-sm" variant="default" onClick={() => navigate('#/settings')}>
          Подключить снова
        </Button>
      </Group>
    </Paper>
  )
}
