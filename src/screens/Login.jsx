import { useState } from 'react'
import { Button, Loader, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core'
import { AUTH_CONFIG_ERROR, signInMessage, signInWithPassword } from '../data/accounts.js'

export default function Login({ loading, sessionError }) {
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const unavailable = sessionError === AUTH_CONFIG_ERROR
  const message = error || sessionError

  const submit = async (event) => {
    event.preventDefault()
    if (busy || unavailable) return
    const form = event.currentTarget
    const data = new FormData(form)
    const email = data.get('email').trim()
    const password = data.get('password')
    form.elements.password.value = ''
    setBusy(true)
    setError(null)
    try {
      await signInWithPassword(email, password)
    } catch (err) {
      setError(signInMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Stack component="main" className="login" align="center" gap="sm">
      <Title order={1}>Musique</Title>
      {loading ? (
        <>
          <Loader size="sm" aria-hidden="true" />
          <Text c="dimmed" role="status">Проверяем вход…</Text>
        </>
      ) : (
        <>
          <Text c="dimmed" size="lg">
            Итоги каждого дня в Яндекс Музыке рядом с вашей записью за этот день: текстом, голосом и фотографиями.
          </Text>
          <form className="login-form" onSubmit={submit} aria-busy={busy}>
            <TextInput
              name="email"
              label="Почта"
              placeholder="name@example.com"
              type="email"
              inputMode="email"
              autoComplete="username"
              required
              disabled={busy || unavailable}
            />
            <PasswordInput
              name="password"
              mt="md"
              label="Пароль"
              placeholder="Введите пароль"
              autoComplete="current-password"
              required
              disabled={busy || unavailable}
            />
            {message && <Text mt="sm" size="sm" c="red" role="alert">{message}</Text>}
            <Button type="submit" mt="md" fullWidth loading={busy} disabled={unavailable}>
              Войти
            </Button>
          </form>
        </>
      )}
    </Stack>
  )
}
