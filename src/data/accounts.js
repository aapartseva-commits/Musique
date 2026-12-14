import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'

export const AUTH_CONFIG_ERROR = 'Вход пока недоступен. Проверьте настройки Supabase и перезапустите приложение.'

const url = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const issuer = url && `${url.replace(/\/+$/, '')}/auth/v1`

function createAuthClient() {
  if (!url || !publishableKey?.startsWith('sb_publishable_')) return null
  try {
    return createClient(url, publishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, flowType: 'pkce' },
    })
  } catch {
    return null
  }
}

const client = createAuthClient()
const initial = { loading: Boolean(client), identity: null, error: client ? null : AUTH_CONFIG_ERROR, notice: null }
const restoreError = 'Не удалось подтвердить сессию. Войдите снова.'
let currentIdentity = null

const signupParam = 'signup'
let signupReturn

function finishSignup() {
  // StrictMode может повторно запускать эффект. Обмениваем одноразовый код только один раз.
  signupReturn ??= (async () => {
    const page = new URL(window.location.href)
    if (page.searchParams.get(signupParam) !== '1') return null
    const code = page.searchParams.get('code')
    const fragment = new URLSearchParams(page.hash.slice(1))
    const failed = [page.searchParams, fragment].some((params) => params.has('error') || params.has('error_code'))

    for (const key of [signupParam, 'code', 'error', 'error_code', 'error_description']) page.searchParams.delete(key)
    if (failed || fragment.has('access_token')) page.hash = ''
    window.history.replaceState(null, '', page)

    if (failed) return 'Ссылка подтверждения больше не действует. Попробуйте зарегистрироваться снова.'
    if (code) {
      try {
        const { data, error } = await client.auth.exchangeCodeForSession(code)
        if (!error && data.session) return null
      } catch {
        // После подтверждения через другой браузер можно войти по почте и паролю.
      }
    }
    return 'После подтверждения почты войдите с вашим паролем.'
  })()
  return signupReturn
}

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
    let subscription
    let notice

    function apply(identity, error = null, loading = false) {
      currentIdentity = identity
      setState({ loading, identity, error, notice })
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

    const restoreFailed = () => {
      if (active && !receivedEvent) apply(null, restoreError)
    }
    const startSession = (confirmationNotice) => {
      if (!active) return
      notice = confirmationNotice
      const { data } = client.auth.onAuthStateChange((event, session) => {
        if (event === 'INITIAL_SESSION' && receivedEvent) return
        receivedEvent = true
        receive(session)
      })
      subscription = data.subscription
      client.auth.getSession().then(({ data, error }) => {
        if (error) restoreFailed()
        else if (active && !receivedEvent) receive(data.session)
      }).catch(restoreFailed)
    }
    finishSignup().then(startSession, () => startSession(null))

    return () => {
      active = false
      clearTimeout(timer)
      subscription?.unsubscribe()
    }
  }, [])

  return state
}

export async function signInWithPassword(email, password) {
  if (!client) throw new Error(AUTH_CONFIG_ERROR)
  const { error } = await client.auth.signInWithPassword({ email, password })
  if (error) throw error
}

export async function signUpWithPassword(email, password) {
  if (!client) throw new Error(AUTH_CONFIG_ERROR)
  const callback = new URL(import.meta.env.BASE_URL, window.location.origin)
  callback.searchParams.set(signupParam, '1')
  const { data, error } = await client.auth.signUp({
    email, password, options: { emailRedirectTo: callback.href },
  })
  if (error) throw error
  return { awaitingEmail: !data.session }
}

export function signUpMessage(error) {
  switch (error?.code) {
    case 'weak_password':
      return 'Выберите более надёжный пароль.'
    case 'email_address_invalid':
      return 'Проверьте адрес почты.'
    case 'signup_disabled':
    case 'email_provider_disabled':
      return 'Регистрация по почте сейчас недоступна.'
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Слишком много попыток. Попробуйте чуть позже.'
    case 'email_address_not_authorized':
      return 'Этот адрес пока не может получать письма от Musique.'
    case 'user_already_exists':
      return 'Если аккаунт с этой почтой уже есть, попробуйте войти.'
    default:
      return 'Не удалось зарегистрироваться. Попробуйте ещё раз чуть позже.'
  }
}

export const isCurrentSession = (identity) => Boolean(identity && currentIdentity === identity)

export function journalClient(identity) {
  if (!client || !isCurrentSession(identity)) throw new Error('Войдите в Musique снова.')
  return client
}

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
