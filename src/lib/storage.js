import { useCallback, useSyncExternalStore } from 'react'

// Ключи localStorage. Компоненты работают с этими «логическими» ключами,
// а данные профиля физически лежат в md.p.<id профиля>.<имя> (см. physicalKey).
export const KEYS = {
  profiles: 'md.profiles', // [{ id, kind: 'email' | 'phone', login, createdAt }] — общий для браузера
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

function read(key, fallback) {
  const pk = physicalKey(key)
  if (!cache.has(pk)) {
    const value = readRaw(pk)
    cache.set(pk, value === undefined ? fallback : value)
  }
  return cache.get(pk)
}

export const getStored = read

export function setStored(key, valueOrFn, fallback) {
  const prev = read(key, fallback)
  const next = typeof valueOrFn === 'function' ? valueOrFn(prev) : valueOrFn
  const pk = physicalKey(key)
  cache.set(pk, next)
  try {
    if (next === undefined) localStorage.removeItem(pk)
    else localStorage.setItem(pk, JSON.stringify(next))
  } catch {
    // например, переполнено хранилище — значение остаётся только в памяти
  }
  listeners.get(key)?.forEach((l) => l())
}

// Вход в профиль (id) или выход (null): все ключи профиля начинают указывать на его данные.
export function setCurrentProfile(id) {
  profileId = id || null
  setStored(KEYS.currentProfile, profileId ?? undefined)
  listeners.forEach((set) => set.forEach((l) => l()))
}

// Перенос данных прежних версий (общие ключи md.*) в профиль id. Старые ключи удаляются после записи новых.
export function moveLegacyData(id) {
  for (const key of PROFILE_KEYS) {
    try {
      const raw = localStorage.getItem(key)
      if (raw != null) {
        localStorage.setItem(physicalKey(key, id), raw)
        localStorage.removeItem(key)
      }
    } catch {
      // хранилище недоступно — данные остаются на прежнем месте
    }
    cache.delete(key)
    cache.delete(physicalKey(key, id))
  }
  try {
    localStorage.removeItem(LEGACY_AUTH_KEY)
  } catch {
    // ничего страшного: флаг больше не используется
  }
}

function subscribe(key, cb) {
  if (!listeners.has(key)) listeners.set(key, new Set())
  listeners.get(key).add(cb)
  return () => listeners.get(key).delete(cb)
}

// Значение из localStorage, общее для всех компонентов.
// fallback должен быть стабильным (константа вне компонента).
export function useStored(key, fallback) {
  const value = useSyncExternalStore(
    useCallback((cb) => subscribe(key, cb), [key]),
    () => read(key, fallback),
  )
  const set = useCallback((v) => setStored(key, v, fallback), [key, fallback])
  return [value, set]
}

export const EMPTY_OBJ = Object.freeze({})
export const EMPTY_ARR = Object.freeze([])
