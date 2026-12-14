import { useEffect, useState } from 'react'
import { Alert, Badge, Button, Group, Paper, Stack, Text, Title } from '@mantine/core'
import { navigate } from '../hooks/useHashRoute.js'
import { YandexRequestError, ymConnect, ymDisconnect, ymProbe, ymStatus, syncHistory } from '../lib/yandex.js'
import { todayKey } from '../lib/date.js'
import { ProbeReport, TokenForm, TokenWarnings } from '../components/YandexToken.jsx'

// Подключение Яндекс Музыки. Токен уходит только локальному серверу разработки и хранится в его памяти.
export default function YandexConnect({ identity, onConnected }) {
  const [status, setStatus] = useState(null)
  const [busy, setBusy] = useState(null) // 'connect' | 'probe' | 'disconnect'
  const [error, setError] = useState(null)
  const [devOnly, setDevOnly] = useState(null)
  const [report, setReport] = useState(null)

  useEffect(() => {
    ymStatus(identity)
      .then(setStatus)
      .catch((e) => setError(e.message))
  }, [identity])

  const run = async (kind, fn) => {
    setBusy(kind)
    setError(null)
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

  const openDiary = async () => {
    onConnected(await syncHistory(identity))
    navigate(`#/day/${todayKey()}`)
  }

  const connect = (token) =>
    run('connect', async () => {
      setStatus(await ymConnect(token, identity))
      await openDiary()
    })

  const probe = () => run('probe', async () => setReport(await ymProbe(identity)))

  const disconnect = () =>
    run('disconnect', async () => {
      setStatus(await ymDisconnect(identity))
      setReport(null)
    })

  const connected = Boolean(status?.connected)

  return (
    <main className="page">
      <header className="day-header">
        <Button variant="subtle" px="xs" onClick={() => navigate('#/')}>
          ← Назад
        </Button>
      </header>

      <Stack gap="md" maw={760} mx="auto">
        <Title order={1} size="h2">
          Подключение Яндекс Музыки
        </Title>
        <Text c="dimmed">
          Musique загрузит вашу историю прослушиваний (Яндекс отдаёт последние 10 дней) и будет дописывать её при каждом
          открытии — история в приложении растёт. Хранятся только треки и даты, не токен.
        </Text>

        <TokenWarnings />

        <Paper withBorder className="card">
          <Group justify="space-between" mb="sm">
            <Title order={2} size="h3">
              Подключение
            </Title>
            {status && (
              <Badge variant="light" color={connected ? 'green' : 'gray'} tt="none">
                {connected ? `Подключено${status.login ? `: ${status.login}` : ''}` : 'Не подключено'}
              </Badge>
            )}
          </Group>

          {!connected ? (
            <TokenForm submitLabel="Подключить" loading={busy === 'connect'} onSubmit={connect} />
          ) : (
            <Group>
              <Button onClick={() => run('connect', openDiary)} loading={busy === 'connect'}>
                Открыть дневник
              </Button>
              <Button variant="default" onClick={probe} loading={busy === 'probe'}>
                Диагностика
              </Button>
              <Button variant="subtle" onClick={disconnect} loading={busy === 'disconnect'}>
                Отключить
              </Button>
            </Group>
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
      </Stack>
    </main>
  )
}
