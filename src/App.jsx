import { useCallback, useEffect, useState } from 'react'
import { Alert, Stack } from '@mantine/core'
import { signOut, useAuthSession } from './data/accounts.js'
import { JournalProfile } from './lib/storage.js'
import { syncHistory, ymDisconnect, ymStatus } from './lib/yandex.js'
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
  const { loading, identity, error } = useAuthSession()
  if (loading || !identity) return <Login loading={loading} sessionError={error} />

  return (
    <JournalProfile.Provider value={identity}>
      <LocalJournal key={identity.sessionId} identity={identity} />
    </JournalProfile.Provider>
  )
}

function LocalJournal({ identity }) {
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState(false)
  const [sync, setSync] = useState({ state: 'checking' })
  const route = useHashRoute()
  const today = todayKey()
  const isFutureDay = route.name === 'day' && route.date > today

  // Синхронизация с Яндекс Музыкой: при запуске и при возвращении на вкладку.
  // Если сервер не подключён (перезапуск, токен стёрт) — показываем сохранённые данные.
  const runSync = useCallback(async () => {
    try {
      const status = await ymStatus(identity)
      if (!status.connected) {
        setSync({ state: 'offline' })
        return
      }
      setSync({ state: 'syncing' })
      await syncHistory(identity)
      setSync({ state: 'ok' })
    } catch (e) {
      setSync({ state: 'error', message: e.message })
    }
  }, [identity])

  useEffect(() => {
    // runSync меняет состояние только после ответа сервера — каскада рендеров нет.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    runSync()
    const onVisible = () => document.visibilityState === 'visible' && runSync()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [runSync])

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

  const onConnected = () => setSync({ state: 'ok' })

  if (route.name === 'yandex') return <YandexConnect identity={identity} onConnected={onConnected} />

  if (route.name === 'settings') return <Settings identity={identity} onSynced={onConnected} />

  const banner = (
    <Stack gap="xs">
      {logoutError && <Alert color="red" role="alert">Не удалось выйти. Попробуйте ещё раз.</Alert>}
      <YandexBanner sync={sync} />
    </Stack>
  )
  const account = { email: identity.user.email, onLogout: logout, loggingOut }

  if (isFutureDay) {
    const d = fromKey(route.date)
    return <Calendar year={d.getFullYear()} month={d.getMonth()} account={account} banner={banner} />
  }
  if (route.name === 'day') return <Day date={route.date} banner={banner} />
  if (route.name === 'home') return <Day date={today} banner={banner} />

  return <Calendar year={route.year} month={route.month} account={account} banner={banner} />

  async function logout() {
    if (loggingOut) return
    const ok = await confirmAction({
      title: 'Выйти из аккаунта?',
      text: 'Дневник и история останутся в этом браузере. Они снова откроются при входе в ту же учётную запись.',
      confirmLabel: 'Выйти',
    })
    if (!ok) return
    setLoggingOut(true)
    setLogoutError(false)
    try {
      await ymDisconnect(identity, AbortSignal.timeout(2000)).catch(() => {})
      await signOut(identity)
      navigate('#/')
    } catch {
      setLogoutError(true)
    } finally {
      setLoggingOut(false)
    }
  }
}
