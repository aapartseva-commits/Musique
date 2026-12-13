// Локальные профили: вход по почте или телефону без пароля и кода подтверждения.
// Это способ разделить данные в одном браузере, а не защита: войти можно под любой почтой.
import { keys as idbKeys, get, set, del } from 'idb-keyval'
import { KEYS, getStored, setStored, setCurrentProfile, moveLegacyData, EMPTY_ARR, EMPTY_OBJ } from './storage.js'
import { mediaKey, newId } from './media.js'

export const LOGIN_ERRORS = {
  email: 'Введите почту',
  phone: 'Введите номер телефона',
  password: 'Введите пароль',
  wrongPassword: 'Неверный пароль',
}

// Почта (kind = 'email') или телефон (kind = 'phone') → { kind, login } в едином виде, иначе null.
export function parseLogin(raw, kind) {
  const s = String(raw ?? '').trim()
  if (!s) return null
  if (kind === 'email') {
    const email = s.replace(/\s+/g, '').toLowerCase()
    return /^[^@]+@[^@]+\.[^@.]+$/.test(email) ? { kind: 'email', login: email } : null
  }
  if (!/^\+?[\d\s()\-.]+$/.test(s)) return null
  let digits = s.replace(/\D/g, '')
  // Российские номера: 8 900 …, 7 900 … и 900 … → +7 900 …
  if (digits.length === 11 && (digits[0] === '8' || digits[0] === '7')) digits = `7${digits.slice(1)}`
  else if (digits.length === 10 && digits[0] === '9' && !s.startsWith('+')) digits = `7${digits}`
  if (digits.length < 10 || digits.length > 15) return null
  return { kind: 'phone', login: `+${digits}` }
}

// Аккаунты, в которые выполнен вход (меню «Аккаунт»). У данных прежней версии списка нет —
// тогда он состоит из открытого профиля.
export function signedInIds() {
  const ids = getStored(KEYS.accounts, null)
  if (ids) return ids
  const cur = getStored(KEYS.currentProfile, null)
  return cur ? [cur] : EMPTY_ARR
}

export function currentProfile() {
  const id = getStored(KEYS.currentProfile, null)
  return id ? getStored(KEYS.profiles, EMPTY_ARR).find((p) => p.id === id) ?? null : null
}

// Фото и голос прежних версий (photos:… и voice:… без префикса) → в профиль id.
// Новая запись делается раньше удаления старой, так что при сбое ничего не теряется.
async function moveLegacyMedia(id) {
  const all = await idbKeys()
  for (const key of all) {
    const m = typeof key === 'string' && key.match(/^(photos|voice):(\d{4}-\d{2}-\d{2})$/)
    if (!m) continue
    await set(mediaKey(m[1], m[2], id), await get(key))
    await del(key)
  }
}

// Войти: найти профиль по почте или телефону и проверить пароль.
// Если профиль не найден — создать новый с этим паролем.
// beforeSwitch вызывается, только если открывается другой профиль (например, чтобы отключить токен Яндекса).
export async function signIn(raw, kind, password, { beforeSwitch } = {}) {
  const parsed = parseLogin(raw, kind)
  if (!parsed) throw new Error(LOGIN_ERRORS[kind])
  const profiles = getStored(KEYS.profiles, EMPTY_ARR)
  let profile = profiles.find((p) => p.login === parsed.login)
  const isNew = !profile
  if (isNew) {
    if (!password) throw new Error(LOGIN_ERRORS.password)
    profile = { id: newId(), ...parsed, password, createdAt: Date.now() }
    if (profiles.length === 0) {
      // Если IndexedDB не отвечает, профиль не создаётся и прежние данные остаются на месте.
      let timer
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('Не удалось перенести сохранённые фото и голос в профиль. Перезагрузите страницу и попробуйте ещё раз.')),
          8000,
        )
      })
      try {
        await Promise.race([moveLegacyMedia(profile.id), timeout])
      } finally {
        clearTimeout(timer)
      }
      moveLegacyData(profile.id)
    }
    setStored(KEYS.profiles, (prev) => [...prev, profile], EMPTY_ARR)
  } else {
    if (!password) throw new Error(LOGIN_ERRORS.password)
    // Старые профили без пароля — допускаем вход
    if (profile.password != null && profile.password !== password) throw new Error(LOGIN_ERRORS.wrongPassword)
  }
  if (profile.id !== getStored(KEYS.currentProfile, null)) await beforeSwitch?.()
  const ids = signedInIds()
  if (!ids.includes(profile.id)) setStored(KEYS.accounts, [...ids, profile.id])
  setCurrentProfile(profile.id)
  const hasHistory = Object.keys(getStored(KEYS.history, EMPTY_OBJ)).length > 0
  return { profile, isNew, hasHistory }
}

// Переключиться на другой аккаунт из списка вошедших.
export function switchAccount(id) {
  if (signedInIds().includes(id)) setCurrentProfile(id)
}

// Выйти из текущего аккаунта: он пропадает из меню (данные остаются в браузере),
// открывается следующий вошедший аккаунт или, если его нет, экран входа.
export function signOut() {
  const cur = getStored(KEYS.currentProfile, null)
  const rest = signedInIds().filter((id) => id !== cur)
  setStored(KEYS.accounts, rest.length ? rest : undefined)
  setCurrentProfile(rest[0] ?? null)
}
