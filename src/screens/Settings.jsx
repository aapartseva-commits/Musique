import { useEffect, useState } from 'react'
import { Alert, Badge, Button, Group, Paper, Stack, Text, Title } from '@mantine/core'
import { navigate } from '../hooks/useHashRoute.js'
import { useJournalSyncInfo } from '../data/journal.js'
import { YandexRequestError, ymConnect, ymDisconnect, ymProbe, ymStatus, syncHistory } from '../lib/yandex.js'
import { formatDayShort } from '../lib/date.js'
import { plural } from '../lib/format.js'
import { ProbeReport, TokenForm, TokenWarnings } from '../components/YandexToken.jsx'

const formatSync = (iso) =>
  new Date(iso).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

// Настройки: состояние подключения Яндекс Музыки и замена токена без выхода из аккаунта.
// Сам токен не показывается — он живёт только в памяти сервера разработки.
export default function Settings({ identity, onSynced }) {
  const { historyStart, lastSync, daysCount } = useJournalSyncInfo()
  const [status, setStatus] = useState(null)
  const [busy, setBusy] = useState(null) // 'token' | 'sync' | 'probe' | 'disconnect'
  const [error, setError] = useState(null)
  const [done, setDone] = useState(null)
  const [report, setReport] = useState(null)
  const [devOnly, setDevOnly] = useState(null)

  useEffect(() => {
    ymStatus(identity)
      .then(setStatus)
      .catch((e) => setError(e.message))
  }, [identity])

  const run = async (kind, fn) => {
    setBusy(kind)
    setError(null)
    setDone(null)
    try {
      await fn()
    } catch (e) {
      if (e instanceof YandexRequestError) {
        setDevOnly(e.message)
      } else {
        setError(e.message)
      }
    } finally {
      setBusy(null)
    }
  }

  const sync = async () => {
    onSynced(await syncHistory(identity))
  }

  const connected = Boolean(status?.connected)

  const saveToken = (token) =>
    run('token', async () => {
      setStatus(await ymConnect(token, identity))
      await sync()
      setDone(connected ? 'Токен заменён, история обновлена.' : 'Подключено, история обновлена.')
    })

  return (
    <main className="page">
      <header className="day-header">
        <Button variant="subtle" px="xs" onClick={() => navigate('#/calendar')}>
          ← Календарь
        </Button>
      </header>

      <Stack gap="md" maw={760} mx="auto">
        <Title order={1} size="h2">
          Настройки
        </Title>

        <Paper withBorder className="card">
          <Title order={2} size="h3" mb="xs">
            Профиль
          </Title>
          <Text size="sm">{identity.user.email}</Text>
          <Text size="sm" c="dimmed" mt={4}>
            Вход и хранение дневника через Supabase.
          </Text>
        </Paper>

        <Paper withBorder className="card">
          <Group justify="space-between" mb="sm">
            <Title order={2} size="h3">
              Яндекс Музыка
            </Title>
            {status && (
              <Badge variant="light" color={connected ? 'green' : 'gray'} tt="none">
                {connected ? `Подключено${status.login ? `: ${status.login}` : ''}` : 'Не подключено'}
              </Badge>
            )}
          </Group>

          <Stack gap={4} mb="md">
            <Text size="sm">
              <Text span c="dimmed" inherit>
                История обновлялась:{' '}
              </Text>
              {lastSync ? formatSync(lastSync) : 'ещё не обновлялась'}
            </Text>
            <Text size="sm">
              <Text span c="dimmed" inherit>
                Сохранено в Supabase:{' '}
              </Text>
              {daysCount > 0
                ? `${daysCount} ${plural(daysCount, ['день', 'дня', 'дней'])}, с ${formatDayShort(historyStart)}`
                : 'пока ничего'}
            </Text>
            {!connected && status && (
              <Text size="sm" c="dimmed">
                Токен не подключён: сервер разработки перезапускали или токен отключили. Сохранённые данные на месте.
              </Text>
            )}
          </Stack>

          {connected && (
            <Group mb="md">
              <Button variant="default" onClick={() => run('sync', async () => { await sync(); setDone('История обновлена.') })} loading={busy === 'sync'}>
                Обновить историю
              </Button>
              <Button variant="default" onClick={() => run('probe', async () => setReport(await ymProbe(identity)))} loading={busy === 'probe'}>
                Диагностика
              </Button>
              <Button
                variant="subtle"
                onClick={() =>
                  run('disconnect', async () => {
                    setStatus(await ymDisconnect(identity))
                    setReport(null)
                  })
                }
                loading={busy === 'disconnect'}
              >
                Отключить токен
              </Button>
            </Group>
          )}

          <Title order={3} size="h5" mb="xs">
            {connected ? 'Заменить токен' : 'Подключить токен'}
          </Title>
          <TokenForm submitLabel={connected ? 'Заменить' : 'Подключить'} loading={busy === 'token'} onSubmit={saveToken} />

          {done && (
            <Text size="sm" c="green" mt="sm">
              {done}
            </Text>
          )}
          {error && (
            <Text size="sm" c="red" mt="sm">
              {error}
            </Text>
          )}

          {devOnly && (
            <Alert variant="light" color="blue" title="Локальный режим" mt="sm">
              <Text size="sm" c="dimmed">
                Подключение Яндекс Музыки доступно только в локальной версии приложения. На сайте (GitHub Pages)
                сохранённая история загружается из базы.
              </Text>
            </Alert>
          )}
        </Paper>

        {report && <ProbeReport report={report} />}

        <TokenWarnings />
      </Stack>
    </main>
  )
}
