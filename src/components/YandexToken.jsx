import { useState } from 'react'
import { Alert, Anchor, Button, Group, List, Paper, PasswordInput, Stack, Table, Text, Title } from '@mantine/core'

// Страница авторизации Яндекса с идентификатором официального приложения Яндекс Музыки
// (так токен получают неофициальные клиенты — своего приложения с доступом к Музыке зарегистрировать нельзя).
const TOKEN_URL = 'https://oauth.yandex.ru/authorize?response_type=token&client_id=23cabbbdc6cd418abb4b39c32c41195d'

export function TokenWarnings() {
  return (
    <Alert color="gray" variant="light" title="Важно">
      <List size="sm" spacing={4}>
        <List.Item>У Яндекс Музыки нет официального интерфейса для сторонних приложений — используется неофициальный, он может перестать работать.</List.Item>
        <List.Item>Токен даёт полный доступ к вашей Яндекс Музыке. Не пересылайте его никому, в том числе в чат.</List.Item>
        <List.Item>Токен хранится только в памяти локального сервера на этом компьютере и стирается кнопкой «Отключить» или при его остановке — тогда подключитесь снова.</List.Item>
        <List.Item>Чтобы определить темп, названия и исполнители треков отправляются в поиск Deezer.</List.Item>
      </List>
    </Alert>
  )
}

// Инструкция и поле токена. onSubmit(token) — асинхронная; поле очищается после отправки.
export function TokenForm({ submitLabel, loading, onSubmit }) {
  const [token, setToken] = useState('')
  const submit = async () => {
    const t = token
    setToken('') // токен не держим в странице после отправки
    await onSubmit(t)
  }
  return (
    <Stack gap="sm">
      <Text size="sm">Как получить токен:</Text>
      <List type="ordered" size="sm" spacing={4}>
        <List.Item>
          Откройте{' '}
          <Anchor href={TOKEN_URL} target="_blank" rel="noreferrer" c="sky.8">
            страницу входа Яндекса ↗
          </Anchor>{' '}
          и войдите в свой аккаунт.
        </List.Item>
        <List.Item>После входа браузер перейдёт на адрес вида …#access_token=XXXX&… — скопируйте часть после «access_token=» до «&».</List.Item>
        <List.Item>Вставьте её ниже и нажмите «{submitLabel}».</List.Item>
      </List>
      <PasswordInput
        label="Токен"
        withAsterisk
        autoComplete="off"
        value={token}
        onChange={(e) => setToken(e.currentTarget.value)}
      />
      <Group>
        <Button onClick={submit} loading={loading} disabled={!token.trim()}>
          {submitLabel}
        </Button>
      </Group>
    </Stack>
  )
}

// Сводка ответов Яндекса без данных аккаунта.
export function ProbeReport({ report }) {
  return (
    <Paper withBorder className="card">
      <Title order={2} size="h3" mb="sm">
        Диагностика
      </Title>
      <Text fw={600} mb="sm">
        {report.verdict}
      </Text>
      <Table.ScrollContainer minWidth={520}>
        <Table verticalSpacing="xs" fz="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Данные</Table.Th>
              <Table.Th>Ответ</Table.Th>
              <Table.Th>Записей</Table.Th>
              <Table.Th>По дням</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {report.checks.map((c) => (
              <Table.Tr key={c.path}>
                <Table.Td>
                  {c.name}
                  <Text size="xs" c="dimmed">
                    {c.path}
                  </Text>
                </Table.Td>
                <Table.Td>{c.ok ? 'да' : c.error || `нет (${c.status})`}</Table.Td>
                <Table.Td>{c.ok ? (c.count ?? '—') : '—'}</Table.Td>
                <Table.Td>{c.dates?.length ? c.dates.join('; ') : '—'}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </Paper>
  )
}
