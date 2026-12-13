// Локальные профили в браузере. Почта и телефон служат идентификаторами, пароль проверяется локально.
import { KEYS, getFreshStored, getStored, setStored, setCurrentProfile, moveLegacyData, EMPTY_ARR, EMPTY_OBJ } from './storage.js'
import { moveLegacyMedia, newId } from './media.js'
import { makePasswordHash, verifyPassword } from './profilePassword.js'
import { excludeDemoHistory } from './history.js'

export const LOGIN_ERRORS = {
  email: 'Введите почту',
  phone: 'Введите номер телефона',
  password: 'Введите пароль',
  passwordConfirmation: 'Повторите пароль',
  passwordsDiffer: 'Пароли не совпадают',
  wrongPassword: 'Неверный пароль',
}

const migrationError = 'Не удалось перенести сохранённые данные в профиль. Попробуйте войти ещё раз.'
const profileSaveError = 'Не удалось сохранить профиль в браузере. Проверьте, есть ли свободное место.'
const persistentWrite = { keepInMemory: false }
let profileOperations = Promise.resolve()

function withProfileLock(operation) {
  const next = profileOperations.then(() => {
    const locks = globalThis.navigator?.locks
    return locks ? locks.request('musique:profiles', operation) : operation()
  })
  profileOperations = next.catch(() => {})
  return next
}

function saveProfiles(profiles) {
  if (!setStored(KEYS.profiles, profiles, EMPTY_ARR, persistentWrite)) throw new Error(profileSaveError)
}

export const needsPasswordSetup = (profile) => !profile?.passwordHash && !profile?.password

async function readAndUpgradeProfiles() {
  const profiles = getFreshStored(KEYS.profiles, EMPTY_ARR)
  if (!profiles.some((profile) => Object.hasOwn(profile, 'password'))) return profiles
  const upgraded = await Promise.all(profiles.map(async ({ password, ...profile }) => (
    password && !profile.passwordHash ? { ...profile, passwordHash: await makePasswordHash(password) } : profile
  )))
  saveProfiles(upgraded)
  return upgraded
}

export function upgradeStoredPasswords() {
  return withProfileLock(readAndUpgradeProfiles)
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

async function completeLegacyMigration(id) {
  const controller = new AbortController()
  const error = new Error(migrationError)
  const timer = setTimeout(() => controller.abort(error), 8000)
  const timedOut = new Promise((_, reject) => {
    controller.signal.addEventListener('abort', () => reject(error), { once: true })
  })
  try {
    await Promise.race([moveLegacyMedia(id, controller.signal), timedOut])
    moveLegacyData(id)
  } catch {
    throw error
  } finally {
    clearTimeout(timer)
  }
}

export function signIn(raw, kind, password, { passwordConfirmation, beforeSwitch } = {}) {
  return withProfileLock(async () => {
    const parsed = parseLogin(raw, kind)
    if (!parsed) throw new Error(LOGIN_ERRORS[kind])
    if (!password) throw new Error(LOGIN_ERRORS.password)
    let profiles = await readAndUpgradeProfiles()
    let profile = profiles.find((entry) => entry.login === parsed.login)
    const isNew = !profile
    if (needsPasswordSetup(profile)) {
      if (!passwordConfirmation) throw new Error(LOGIN_ERRORS.passwordConfirmation)
      if (password !== passwordConfirmation) throw new Error(LOGIN_ERRORS.passwordsDiffer)
      const passwordHash = await makePasswordHash(password)
      if (isNew) {
        profile = { id: newId(), ...parsed, passwordHash, createdAt: Date.now() }
        if (profiles.length === 0) profile.pendingLegacyMigration = true
        profiles = [...profiles, profile]
      } else {
        profile = { ...profile, passwordHash }
        profiles = profiles.map((entry) => entry.id === profile.id ? profile : entry)
      }
      // Идентификатор первого профиля должен пережить таймаут до начала переноса.
      saveProfiles(profiles)
    } else if (!(await verifyPassword(password, profile.passwordHash))) {
      throw new Error(LOGIN_ERRORS.wrongPassword)
    }

    if (profile.pendingLegacyMigration) {
      await completeLegacyMigration(profile.id)
      const { pendingLegacyMigration: _, ...migrated } = profile
      profile = migrated
      saveProfiles(profiles.map((entry) => entry.id === profile.id ? profile : entry))
    }
    if (profile.id !== getStored(KEYS.currentProfile, null)) await beforeSwitch?.()
    const ids = getFreshStored(KEYS.accounts, signedInIds())
    if (!ids.includes(profile.id) && !setStored(KEYS.accounts, [...ids, profile.id], EMPTY_ARR, persistentWrite)) {
      throw new Error(profileSaveError)
    }
    if (!setCurrentProfile(profile.id)) throw new Error(profileSaveError)
    const hasHistory = Object.keys(excludeDemoHistory(getStored(KEYS.history, EMPTY_OBJ))).length > 0
    return { profile, isNew, hasHistory }
  })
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
