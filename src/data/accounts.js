import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { setJournalProfile } from '../lib/storage.js'

export const AUTH_CONFIG_ERROR = 'Вход пока недоступен. Проверьте настройки Supabase и перезапустите приложение.'

const url = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const issuer = url && `${url.replace(/\/+$/, '')}/auth/v1`

function createAuthClient() {
  if (!url || !publishableKey?.startsWith('sb_publishable_')) return null
  try {
    return createClient(url, publishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    })
  } catch {
    return null
  }
}

const client = createAuthClient()
const initial = { loading: Boolean(client), identity: null, error: client ? null : AUTH_CONFIG_ERROR }
const restoreError = 'Не удалось подтвердить сессию. Войдите снова.'
let currentIdentity = null

// Определяем, соответствует ли выданный SDK токен уже проверенной сессии.
function sessionIdOf(token) {
  try {
    const payload = token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/')
    return JSON.parse(atob(payload)).session_id
  } catch {
    return null
  }
}

export function useAuthSession() {
  const [state, setState] = useState(initial)

  useEffect(() => {
    if (!client) return
    let active = true
    let receivedEvent = false
    let revision = 0
    let timer

    function apply(identity, error = null, loading = false) {
      currentIdentity = identity
      setJournalProfile(identity?.user.id ?? null)
      setState({ loading, identity, error })
    }

    function receive(session) {
      const version = ++revision
      clearTimeout(timer)
      if (!session) {
        apply(null)
        return
      }

      const sessionId = sessionIdOf(session.access_token)
      if (currentIdentity && currentIdentity.sessionId === sessionId && currentIdentity.user.id === session.user?.id) {
        if (currentIdentity.user.email !== session.user.email) apply({ ...currentIdentity, user: session.user })
        return
      }

      apply(null, null, true)
      // Supabase освобождает внутреннюю блокировку после возврата из обработчика события.
      timer = setTimeout(async () => {
        let claims
        try {
          const { data } = await client.auth.getClaims(session.access_token)
          claims = data?.claims
        } catch {
          // Ошибку верификации показываем обычным сообщением о сессии.
        }
        if (!active || version !== revision) return
        if (claims?.iss !== issuer || claims?.role !== 'authenticated' || claims.is_anonymous ||
          !sessionId || claims.session_id !== sessionId || claims.sub !== session.user?.id) {
          apply(null, restoreError)
          return
        }
        apply({ user: session.user, sessionId })
      }, 0)
    }

    const { data: { subscription } } = client.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION' && receivedEvent) return
      receivedEvent = true
      receive(session)
    })
    const restoreFailed = () => {
      if (active && !receivedEvent) apply(null, restoreError)
    }
    client.auth.getSession().then(({ data, error }) => {
      if (error) restoreFailed()
      else if (active && !receivedEvent) receive(data.session)
    }).catch(restoreFailed)

    return () => {
      active = false
      clearTimeout(timer)
      subscription.unsubscribe()
    }
  }, [])

  return state
}

export async function signInWithPassword(email, password) {
  if (!client) throw new Error(AUTH_CONFIG_ERROR)
  const { error } = await client.auth.signInWithPassword({ email, password })
  if (error) throw error
}

export const isCurrentSession = (identity) => Boolean(identity && currentIdentity === identity)

export async function accessTokenFor(identity) {
  if (!client || !isCurrentSession(identity)) return null
  const { data: { session } } = await client.auth.getSession()
  if (!session || !isCurrentSession(identity)) return null
  return sessionIdOf(session.access_token) === identity.sessionId ? session.access_token : null
}

export async function signOut(identity) {
  if (!client || !await accessTokenFor(identity)) return
  const { error } = await client.auth.signOut({ scope: 'local' })
  if (error) throw error
}

export function signInMessage(error) {
  switch (error?.code) {
    case 'invalid_credentials':
      return 'Неверная почта или пароль.'
    case 'email_not_confirmed':
      return 'Подтвердите почту перед входом.'
    case 'over_request_rate_limit':
      return 'Слишком много попыток. Попробуйте чуть позже.'
    default:
      return 'Не удалось войти. Проверьте подключение и попробуйте ещё раз.'
  }
}
