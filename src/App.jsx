import { useCallback, useEffect, useState } from 'react'
import { KEYS, useStored } from './lib/storage.js'
import { dropDemoHistory, syncHistory, ymDisconnect, ymStatus } from './lib/yandex.js'
import { currentProfile, signOut, switchAccount, upgradeStoredPasswords } from './lib/profiles.js'
import { confirmAction } from './lib/confirm.js'
import { fromKey, todayKey } from './lib/date.js'
import { useHashRoute, navigate } from './hooks/useHashRoute.js'
import Login from './screens/Login.jsx'
import Calendar from './screens/Calendar.jsx'
import Day from './screens/Day.jsx'
import YandexConnect from './screens/YandexConnect.jsx'
import Settings from './screens/Settings.jsx'
import YandexBanner from './components/YandexBanner.jsx'

// Данные прежней демо-версии удаляются один раз при запуске.
dropDemoHistory()
upgradeStoredPasswords().catch(() => {
  console.warn('Musique: не удалось обновить сохранённые пароли. Приложение повторит попытку при входе.')
})

export default function App() {
  // Вход — это профиль (почта или телефон), под которым открыт дневник.
  const [profileId] = useStored(KEYS.currentProfile, null)
  const auth = Boolean(profileId)
  const [sync, setSync] = useState({ state: 'checking' })
  const route = useHashRoute()
  const today = todayKey()
  const isFutureDay = route.name === 'day' && route.date > today

  // Синхронизация с Яндекс Музыкой: при запуске и при возвращении на вкладку.
  // Если сервер не подключён (перезапуск, токен стёрт) — показываем сохранённые данные.
  const runSync = useCallback(async () => {
    try {
      const status = await ymStatus()
      if (!status.connected) {
        setSync({ state: 'offline' })
        return
      }
      setSync({ state: 'syncing' })
      await syncHistory()
      setSync({ state: 'ok' })
    } catch (e) {
      setSync({ state: 'error', message: e.message })
    }
  }, [])

  useEffect(() => {
    if (!auth) return
    // runSync меняет состояние только после ответа сервера — каскада рендеров нет.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    runSync()
    const onVisible = () => document.visibilityState === 'visible' && runSync()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [auth, profileId, runSync])

  // Будущий день по прямой ссылке → календарь этого месяца.
  useEffect(() => {
    if (auth && isFutureDay) {
      window.history.replaceState(null, '', `#/calendar/${route.date.slice(0, 7)}`)
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    }
  }, [auth, isFutureDay, route.date])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [route.name, route.date])

  const onConnected = () => setSync({ state: 'ok' })

  if (!auth) return <Login />

  if (route.name === 'add-account') return <Login adding onCancel={() => navigate('#/calendar')} beforeSwitch={leaveYandex} />

  if (route.name === 'yandex') return <YandexConnect onConnected={onConnected} />

  if (route.name === 'settings') return <Settings onSynced={() => setSync({ state: 'ok' })} />

  const banner = <YandexBanner sync={sync} />
  const account = { onSwitch: switchTo, onAdd: () => navigate('#/add-account'), onLogout: logout }

  if (isFutureDay) {
    const d = fromKey(route.date)
    return <Calendar year={d.getFullYear()} month={d.getMonth()} account={account} banner={banner} />
  }
  if (route.name === 'day') return <Day date={route.date} banner={banner} />
  if (route.name === 'home') return <Day date={today} banner={banner} />

  return <Calendar year={route.year} month={route.month} account={account} banner={banner} />

  // Токен Яндекс Музыки принадлежит аккаунту Яндекса, подключённому из текущего профиля,
  // поэтому при выходе, переключении и добавлении аккаунта он отключается.
  async function leaveYandex() {
    try {
      await ymDisconnect()
    } catch {
      // посредник может быть не запущен — это не мешает сменить аккаунт
    }
  }

  // «Выйти из аккаунта» — после подтверждения. Данные профиля остаются в браузере.
  async function logout() {
    const p = currentProfile()
    const ok = await confirmAction({
      title: 'Выйти из аккаунта?',
      text: `Вы выйдете из аккаунта ${p?.login ?? ''}. Дневник и история останутся в этом браузере и вернутся, когда вы снова войдёте ${
        p?.kind === 'phone' ? 'с этим номером' : 'с этой почтой'
      }. Яндекс Музыка будет отключена.`,
      confirmLabel: 'Выйти',
    })
    if (!ok) return
    await leaveYandex()
    signOut()
    navigate('#/')
  }

  async function switchTo(id) {
    await leaveYandex()
    switchAccount(id)
    navigate('#/')
  }
}
