import { useCallback, useSyncExternalStore } from 'react'

// Ключи localStorage. Компоненты работают с этими «логическими» ключами,
// а данные профиля физически лежат в md.p.<id профиля>.<имя> (см. physicalKey).
export const KEYS = {
  profiles: 'md.profiles', // локальные профили и хеши их паролей — общий для браузера
  currentProfile: 'md.currentProfile', // id профиля, открытого сейчас — общий
  accounts: 'md.accounts', // [id профилей, в которые выполнен вход] — меню «Аккаунт», общий
  bpmCache: 'md.bpmCache', // { trackId: BPM | 0 } — BPM из Deezer, 0 = не найден — общий
  history: 'md.history', // { 'ГГГГ-ММ-ДД': [прослушивания из Яндекс Музыки] } — копится при каждой синхронизации
  historyStart: 'md.historyStart', // 'ГГГГ-ММ-ДД' — с какого дня доступна история
  manualTracks: 'md.manualTracks', // [треки, добавленные по ссылке]
  songOfDay: 'md.songOfDay', // { 'ГГГГ-ММ-ДД': ключ трека }
  notes: 'md.notes', // { 'ГГГГ-ММ-ДД': текст }
  mediaCounts: 'md.mediaCounts', // { 'ГГГГ-ММ-ДД': { photos, voice } } — для значка в календаре
  ymLastSync: 'md.ymLastSync', // время последней синхронизации с Яндекс Музыкой
}

// Флаг входа прежних версий (до профилей). Удаляется при переносе данных в первый профиль.
export const LEGACY_AUTH_KEY = 'md.auth'

const GLOBAL_KEYS = new Set([KEYS.profiles, KEYS.currentProfile, KEYS.accounts, KEYS.bpmCache])
// Ключи, которые принадлежат профилю.
export const PROFILE_KEYS = Object.values(KEYS).filter((k) => !GLOBAL_KEYS.has(k))

function readRaw(key) {
  try {
    const raw = localStorage.getItem(key)
    return raw == null ? undefined : JSON.parse(raw)
  } catch {
    return undefined
  }
}

let profileId = readRaw(KEYS.currentProfile) ?? null
export const currentProfileId = () => profileId

// Без входа ключи профиля указывают на прежние общие ключи — так их видит перенос и очистка демо-данных.
export function physicalKey(key, id = profileId) {
  if (GLOBAL_KEYS.has(key) || !id) return key
  return `md.p.${id}.${key.slice('md.'.length)}`
}

const cache = new Map() // по физическому ключу
const listeners = new Map() // по логическому ключу

function read(key, fallback, id) {
  const pk = physicalKey(key, id)
  if (!cache.has(pk)) {
    const value = readRaw(pk)
    cache.set(pk, value === undefined ? fallback : value)
  }
  return cache.get(pk)
}

export const getStored = read

export function getFreshStored(key, fallback, id) {
  const value = readRaw(physicalKey(key, id))
  return value === undefined ? fallback : value
}

export function setStored(key, valueOrFn, fallback, { id = profileId, fresh = false, keepInMemory = true } = {}) {
  const prev = fresh ? getFreshStored(key, fallback, id) : read(key, fallback, id)
  const next = typeof valueOrFn === 'function' ? valueOrFn(prev) : valueOrFn
  const pk = physicalKey(key, id)
  let saved = true
  try {
    if (next === undefined) localStorage.removeItem(pk)
    else localStorage.setItem(pk, JSON.stringify(next))
  } catch {
    saved = false
    if (!keepInMemory) return false
  }
  cache.set(pk, next)
  if (GLOBAL_KEYS.has(key) || id === profileId) listeners.get(key)?.forEach((l) => l())
  return saved
}

// Вход в профиль (id) или выход (null): все ключи профиля начинают указывать на его данные.
export function setCurrentProfile(id) {
  const previous = profileId
  profileId = id || null
  if (!setStored(KEYS.currentProfile, profileId ?? undefined, null, { keepInMemory: false })) {
    profileId = previous
    return false
  }
  listeners.forEach((set) => set.forEach((l) => l()))
  return true
}

// Перенос данных прежних версий (общие ключи md.*) в профиль id. Старые ключи удаляются после записи новых.
export function moveLegacyData(id) {
  for (const key of PROFILE_KEYS) {
    const target = physicalKey(key, id)
    const raw = localStorage.getItem(key)
    if (raw != null) {
      localStorage.setItem(target, raw)
      localStorage.removeItem(key)
    }
    cache.delete(key)
    cache.delete(target)
  }
  localStorage.removeItem(LEGACY_AUTH_KEY)
}

function subscribe(key, cb) {
  if (!listeners.has(key)) listeners.set(key, new Set())
  listeners.get(key).add(cb)
  return () => listeners.get(key).delete(cb)
}

// Значение из localStorage, общее для всех компонентов.
// fallback должен быть стабильным (константа вне компонента).
export function useStored(key, fallback) {
  const id = profileId
  const value = useSyncExternalStore(
    useCallback((cb) => subscribe(key, cb), [key]),
    () => read(key, fallback),
  )
  const set = useCallback((v) => setStored(key, v, fallback, { id }), [key, fallback, id])
  return [value, set]
}

export const EMPTY_OBJ = Object.freeze({})
export const EMPTY_ARR = Object.freeze([])
