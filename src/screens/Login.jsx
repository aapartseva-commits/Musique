import { useState } from 'react'
import { Alert, Button, Loader, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core'
import {
  AUTH_CONFIG_ERROR, signInMessage, signInWithPassword, signUpMessage, signUpWithPassword,
} from '../data/accounts.js'

export default function Login({ loading, sessionError, notice }) {
  const [registering, setRegistering] = useState(false)
  const [email, setEmail] = useState('')
  const [awaitingEmail, setAwaitingEmail] = useState(false)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const unavailable = sessionError === AUTH_CONFIG_ERROR
  const message = error || sessionError

  const switchMode = (next) => {
    setRegistering(next)
    setAwaitingEmail(false)
    setError(null)
  }

  const submit = async (event) => {
    event.preventDefault()
    if (busy || unavailable) return
    const form = event.currentTarget
    const data = new FormData(form)
    const address = data.get('email').trim()
    const password = data.get('password')
    if (registering && password !== data.get('repeatPassword')) {
      setError('Пароли не совпадают.')
      return
    }
    form.elements.password.value = ''
    if (registering) form.elements.repeatPassword.value = ''
    setBusy(true)
    setError(null)
    try {
      if (registering) {
        const result = await signUpWithPassword(address, password)
        if (result.awaitingEmail) setAwaitingEmail(true)
      } else {
        await signInWithPassword(address, password)
      }
    } catch (failure) {
      setError(registering ? signUpMessage(failure) : signInMessage(failure))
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
      ) : awaitingEmail ? (
        <>
          <Alert title="Проверьте почту" role="status" ta="left">
            Откройте письмо со ссылкой для подтверждения адреса {email}. Если письма нет, проверьте папку «Спам».
          </Alert>
          <Button variant="subtle" onClick={() => switchMode(false)}>Перейти ко входу</Button>
        </>
      ) : (
        <>
          <Text c="dimmed" size="lg">
            {registering
              ? 'Создайте аккаунт, чтобы вести свой музыкальный дневник.'
              : 'Итоги каждого дня в Яндекс Музыке рядом с вашей записью за этот день: текстом, голосом и фотографиями.'}
          </Text>
          <form key={registering ? 'signup' : 'signin'} className="login-form" onSubmit={submit} aria-busy={busy}>
            <TextInput
              name="email"
              label="Почта"
              placeholder="name@example.com"
              type="email"
              inputMode="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.currentTarget.value)}
              required
              disabled={busy || unavailable}
            />
            <PasswordInput
              name="password"
              mt="md"
              label="Пароль"
              placeholder="Введите пароль"
              autoComplete={registering ? 'new-password' : 'current-password'}
              description={registering ? 'Не менее 6 символов' : undefined}
              minLength={registering ? 6 : undefined}
              required
              disabled={busy || unavailable}
            />
            {registering && (
              <PasswordInput
                name="repeatPassword"
                mt="md"
                label="Повторите пароль"
                autoComplete="new-password"
                required
                disabled={busy || unavailable}
              />
            )}
            {notice && !registering && !message && <Text mt="sm" size="sm" role="status">{notice}</Text>}
            {message && <Text mt="sm" size="sm" c="red" role="alert">{message}</Text>}
            <Button type="submit" mt="md" fullWidth loading={busy} disabled={unavailable}>
              {registering ? 'Создать аккаунт' : 'Войти'}
            </Button>
          </form>
          <Button variant="subtle" onClick={() => switchMode(!registering)} disabled={busy || unavailable}>
            {registering ? 'Уже есть аккаунт? Войти' : 'Зарегистрироваться'}
          </Button>
        </>
      )}
    </Stack>
  )
}
