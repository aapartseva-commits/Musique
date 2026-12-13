import { useState } from 'react'
import { Button, PasswordInput, SegmentedControl, Stack, Text, TextInput, Title } from '@mantine/core'
import { navigate } from '../hooks/useHashRoute.js'
import { signIn } from '../lib/profiles.js'

// Два способа входа — по почте и по телефону. У каждого своё поле; введённое в одном не теряется при переключении.
const FIELDS = {
  email: { label: 'Почта', placeholder: 'name@example.com', type: 'email', autoComplete: 'email', inputMode: 'email' },
  phone: { label: 'Телефон', placeholder: '+7 900 000-00-00', type: 'tel', autoComplete: 'tel', inputMode: 'tel' },
}

// adding — вход ещё в один аккаунт из меню «Аккаунт»: заголовок «Добавить аккаунт» и кнопка «Отмена».
export default function Login({ adding = false, onCancel, beforeSwitch }) {
  const [kind, setKind] = useState('email')
  const [values, setValues] = useState({ email: '', phone: '', password: '' })
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const field = FIELDS[kind]

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const { hasHistory } = await signIn(values[kind], kind, values.password, { beforeSwitch })
      // Профиль без истории — сначала подключить Яндекс Музыку; с историей — сразу сегодняшний день.
      // Если до входа открыли ссылку на день или календарь, остаёмся на ней.
      if (!hasHistory) navigate('#/yandex')
      else if (!window.location.hash || window.location.hash === '#/' || window.location.hash === '#/yandex' || adding) navigate('#/')
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Stack component="main" className="login" align="center" gap="sm">
      <Title order={1}>{adding ? 'Добавить аккаунт' : 'Musique'}</Title>
      <Text c="dimmed" size="lg">
        {adding
          ? 'Войдите ещё в один аккаунт — переключаться между ними можно в меню «Аккаунт».'
          : 'Итоги каждого дня в Яндекс Музыке рядом с вашей записью за этот день: текстом, голосом и фотографиями.'}
      </Text>
      <form className="login-form" onSubmit={submit} noValidate>
        <SegmentedControl
          className="login-switch"
          fullWidth
          size="md"
          radius="md"
          value={kind}
          onChange={(v) => {
            setKind(v)
            setError(null)
          }}
          data={[
            { label: 'По почте', value: 'email' },
            { label: 'По телефону', value: 'phone' },
          ]}
        />
        <TextInput
          key={kind}
          mt="md"
          label={field.label}
          placeholder={field.placeholder}
          type={field.type}
          inputMode={field.inputMode}
          autoComplete={field.autoComplete}
          value={values[kind]}
          onChange={(e) => {
            const v = e.currentTarget.value
            setValues((prev) => ({ ...prev, [kind]: v }))
            setError(null)
          }}
          error={error}
        />
        <PasswordInput
          mt="md"
          label="Пароль"
          placeholder="Введите пароль"
          autoComplete={adding ? 'off' : 'current-password'}
          value={values.password}
          onChange={(e) => {
            const v = e.currentTarget.value
            setValues((prev) => ({ ...prev, password: v }))
            setError(null)
          }}
        />
        <Button type="submit" mt="md" fullWidth loading={busy}>
          {adding ? 'Добавить' : 'Войти'}
        </Button>
        {adding && (
          <Button variant="subtle" mt="xs" fullWidth onClick={onCancel}>
            Отмена
          </Button>
        )}
      </form>
    </Stack>
  )
}
