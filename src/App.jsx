import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, Button, Loader, Stack, Text } from '@mantine/core'
import { signOut, useAuthSession } from './data/accounts.js'
import { JournalProvider, useJournal } from './data/journal.js'
import { syncHistory, waitForHistorySync, ymDisconnect, ymStatus } from './lib/yandex.js'
import { confirmAction } from './lib/confirm.js'
import { fromKey, todayKey } from './lib/date.js'
import { useHashRoute, navigate } from './hooks/useHashRoute.js'
import Login from './screens/Login.jsx'
import Calendar from './screens/Calendar.jsx'
import Day from './screens/Day.jsx'
import YandexConnect from './screens/YandexConnect.jsx'
import Settings from './screens/Settings.jsx'
import YandexBanner from './components/YandexBanner.jsx'

export default function App() {
  const { loading, identity, error, notice } = useAuthSession()
  if (loading || !identity) return <Login loading={loading} sessionError={error} notice={notice} />

  return (
    <JournalProvider key={identity.sessionId} identity={identity}>
      <CloudJournal identity={identity} />
    </JournalProvider>
  )
}

function CloudJournal({ identity }) {
  const { data, error, retryLoad, applySync, drafts, flushNotes } = useJournal()
  const ready = Boolean(data)
  const [loggingOut, setLoggingOut] = useState(false)
  const logoutInProgress = useRef(false)
  const autoSync = useRef(null)
  const [logoutError, setLogoutError] = useState(null)
  const [sync, setSync] = useState({ state: 'checking' })
  const route = useHashRoute()
  const today = todayKey()
  const isFutureDay = route.name === 'day' && route.date > today

  // Синхронизация с Яндекс Музыкой: при запуске и при возвращении на вкладку.
  // Если сервер не подключён (перезапуск, токен стёрт) — показываем сохранённые данные.
  const runSync = useCallback(() => {
    if (logoutInProgress.current || autoSync.current) return
    async function updateHistory() {
      try {
        const status = await ymStatus(identity)
        if (!status.connected) {
          setSync({ state: 'offline' })
          return
        }
        setSync({ state: 'syncing' })
        applySync(await syncHistory(identity))
        setSync({ state: 'ok' })
      } catch (e) {
        setSync({ state: 'error', message: e.message })
      }
    }
    const pending = updateHistory()
    autoSync.current = pending
    void pending.finally(() => {
      if (autoSync.current === pending) autoSync.current = null
    })
  }, [identity, applySync])

  useEffect(() => {
    if (!ready) return
    // runSync меняет состояние только после ответа сервера — каскада рендеров нет.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    runSync()
    const onVisible = () => document.visibilityState === 'visible' && runSync()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [runSync, ready])

  // Будущий день по прямой ссылке → календарь этого месяца.
  useEffect(() => {
    if (isFutureDay) {
      window.history.replaceState(null, '', `#/calendar/${route.date.slice(0, 7)}`)
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    }
  }, [isFutureDay, route.date])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [route.name, route.date])

  const onConnected = (snapshot) => {
    applySync(snapshot)
    setSync({ state: 'ok' })
  }

  if (!ready) return (
    <Stack component="main" className="login" align="center">
      {error ? (
        <>
          <Alert color="red" role="alert">{error}</Alert>
          <Button onClick={retryLoad}>Повторить загрузку</Button>
        </>
      ) : (
        <><Loader size="sm" /><Text role="status">Загружаем дневник…</Text></>
      )}
      <Button variant="subtle" loading={loggingOut} onClick={logout}>Выйти из аккаунта</Button>
      {logoutError && <Alert color="red" role="alert">{logoutError}</Alert>}
    </Stack>
  )

  if (loggingOut) return (
    <Stack component="main" className="login" align="center">
      <Loader size="sm" aria-hidden="true" />
      <Text role="status">Завершаем сохранение дневника…</Text>
    </Stack>
  )

  if (route.name === 'yandex') return <YandexConnect identity={identity} onConnected={onConnected} />

  if (route.name === 'settings') return <Settings identity={identity} onSynced={onConnected} />

  const unsavedDay = Object.keys(drafts).find((day) => ['error', 'conflict'].includes(drafts[day].status))
  const banner = (
    <Stack gap="xs">
      {logoutError && (
        <Alert color="red" role="alert">
          {logoutError}
          {unsavedDay && <Button variant="subtle" size="compact-sm" onClick={() => navigate(`#/day/${unsavedDay}`)}>Открыть заметку</Button>}
        </Alert>
      )}
      <YandexBanner sync={sync} />
    </Stack>
  )
  const account = { email: identity.user.email, onLogout: logout, loggingOut }

  if (isFutureDay) {
    const d = fromKey(route.date)
    return <Calendar year={d.getFullYear()} month={d.getMonth()} account={account} banner={banner} />
  }
  if (route.name === 'day') return <Day key={route.date} date={route.date} banner={banner} />
  if (route.name === 'home') return <Day key={today} date={today} banner={banner} />

  return <Calendar year={route.year} month={route.month} account={account} banner={banner} />

  async function logout() {
    if (loggingOut) return
    const ok = await confirmAction({
      title: 'Выйти из аккаунта?',
      text: 'Сохранённые записи снова откроются при входе в ту же учётную запись.',
      confirmLabel: 'Выйти',
    })
    if (!ok || logoutInProgress.current) return
    logoutInProgress.current = true
    setLoggingOut(true)
    setLogoutError(null)
    try {
      if (!await flushNotes()) {
        setLogoutError('Не удалось сохранить заметку. Исправьте ошибку сохранения и повторите выход.')
        return
      }
      // Если история загружается, даём запросу закончить, прежде чем закрыть сессию.
      await Promise.all([autoSync.current, waitForHistorySync(identity)])
      await ymDisconnect(identity, AbortSignal.timeout(2000)).catch(() => {})
      await signOut(identity)
      navigate('#/')
    } catch {
      setLogoutError('Не удалось выйти. Попробуйте ещё раз.')
    } finally {
      logoutInProgress.current = false
      setLoggingOut(false)
    }
  }
}
