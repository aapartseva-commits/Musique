// @vitest-environment jsdom

import { MantineProvider } from '@mantine/core'
import { ModalsProvider } from '@mantine/modals'
import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../src/App.jsx'
import { testClient, testUser } from './supabase.js'

const auth = vi.hoisted(() => ({
  journalClient: vi.fn(),
  signOut: vi.fn(),
  setIdentity: null,
}))

vi.mock('../src/data/accounts.js', async (importOriginal) => ({
  ...await importOriginal(),
  journalClient: auth.journalClient,
  isCurrentSession: () => true,
  signOut: auth.signOut,
  useAuthSession() {
    const [identity, setIdentity] = useState({ user: testUser, sessionId: 'session-1' })
    auth.setIdentity = setIdentity
    return { identity, loading: false }
  },
}))

vi.mock('../src/lib/yandex.js', async (importOriginal) => ({
  ...await importOriginal(),
  ymStatus: async () => ({ connected: false }),
  ymDisconnect: async () => ({ connected: false }),
  waitForHistorySync: async () => {},
}))

const day = '2025-06-10'
const dayRoute = `/#/day/${day}`
const calendarRoute = `/#/calendar/${day.slice(0, 7)}`
let root
let writeNote

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('scrollTo', vi.fn())
  Object.defineProperty(document, 'fonts', { configurable: true, value: new EventTarget() })
  vi.stubGlobal('matchMedia', (media) => ({
    matches: false, media, addEventListener() {}, removeEventListener() {},
  }))

  let saved = null
  writeNote = vi.fn(async () => true)
  auth.signOut.mockReset().mockImplementation(async () => auth.setIdentity(null))
  auth.journalClient.mockReturnValue(testClient(async (input, { method, body }) => {
    const { pathname } = new URL(input)
    if (method === 'GET') {
      return Response.json(pathname === '/rest/v1/daily_notes' && saved ? [saved] : [])
    }
    if (method === 'POST' && pathname === '/rest/v1/profiles') return new Response(null, { status: 204 })
    if (method === 'POST' && pathname === '/rest/v1/daily_notes') {
      const values = JSON.parse(body)
      if (!await writeNote(values)) {
        return Response.json({ code: '57014', message: 'Test write failed' }, { status: 500 })
      }
      saved = { day: values.day, body: values.body, revision: 1 }
      return Response.json(saved, { status: 201 })
    }
    throw new Error(`Unexpected request: ${method} ${pathname}`)
  }))

  window.history.replaceState(null, '', dayRoute)
  const container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => {
    root.render(
      <MantineProvider env="test">
        <ModalsProvider>
          <App />
        </ModalsProvider>
      </MantineProvider>,
    )
  })
})

afterEach(async () => {
  await act(async () => root?.unmount())
  document.body.replaceChildren()
  delete document.fonts
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function noteField() {
  const field = document.querySelector('textarea[placeholder="Что сегодня произошло?"]')
  expect(field).not.toBeNull()
  return field
}

async function typeNote(text) {
  const value = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')
  await act(async () => {
    const field = noteField()
    value.set.call(field, text)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

async function click(label) {
  const button = [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === label)
  expect(button, `Кнопка «${label}»`).toBeDefined()
  await act(async () => button.click())
}

async function openRoute(path) {
  await act(async () => {
    window.history.replaceState(null, '', path)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })
}

async function requestLogout() {
  await openRoute(calendarRoute)
  await click('Аккаунт')
  await click('Выйти из аккаунта')
  await click('Выйти')
}

test('подтверждённый выход сразу сохраняет черновик и ждёт ответа Supabase', async () => {
  const text = 'Заметка перед выходом'
  const pending = Promise.withResolvers()
  writeNote.mockReturnValueOnce(pending.promise)

  await typeNote(text)
  expect(writeNote).not.toHaveBeenCalled()
  await requestLogout()

  expect(writeNote).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    user_id: testUser.id, day, body: text,
  }))
  expect(document.body.textContent).toContain('Завершаем сохранение дневника…')
  expect(auth.signOut).not.toHaveBeenCalled()

  await act(async () => pending.resolve(true))
  expect(auth.signOut).toHaveBeenCalledTimes(1)
  expect(document.querySelector('input[name="email"]')).not.toBeNull()

  await openRoute(dayRoute)
  await act(async () => auth.setIdentity({ user: testUser, sessionId: 'session-2' }))
  expect(noteField().value).toBe(text)
})

test('ошибка записи отменяет выход и оставляет черновик доступным для повтора', async () => {
  const text = 'Черновик для повторного сохранения'
  writeNote.mockResolvedValueOnce(false)

  await typeNote(text)
  await requestLogout()

  expect(auth.signOut).not.toHaveBeenCalled()
  expect(document.body.textContent).toContain('Не удалось сохранить заметку.')
  await openRoute(dayRoute)
  expect(noteField().value).toBe(text)
  expect(document.body.textContent).not.toContain('Сохранено ✓')

  await click('Повторить сохранение заметки')
  expect(writeNote.mock.calls.map(([payload]) => payload.body)).toEqual([text, text])
  expect(document.body.textContent).toContain('Сохранено ✓')
  expect(auth.signOut).not.toHaveBeenCalled()

  await requestLogout()
  expect(auth.signOut).toHaveBeenCalledTimes(1)
})
