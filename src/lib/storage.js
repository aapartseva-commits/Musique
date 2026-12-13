import { createContext, useCallback, useContext, useSyncExternalStore } from 'react'

// Ключи localStorage. Компоненты работают с этими «логическими» ключами,
// а данные профиля физически лежат в md.p.<id профиля>.<имя> (см. physicalKey).
export const KEYS = {
  bpmCache: 'md.bpmCache', // { trackId: BPM | 0 } — BPM из Deezer, 0 = не найден — общий
  history: 'md.history', // { 'ГГГГ-ММ-ДД': [прослушивания из Яндекс Музыки] } — копится при каждой синхронизации
  historyStart: 'md.historyStart', // 'ГГГГ-ММ-ДД' — с какого дня доступна история
  manualTracks: 'md.manualTracks', // [треки, добавленные по ссылке]
  songOfDay: 'md.songOfDay', // { 'ГГГГ-ММ-ДД': ключ трека }
  notes: 'md.notes', // { 'ГГГГ-ММ-ДД': текст }
  mediaCounts: 'md.mediaCounts', // { 'ГГГГ-ММ-ДД': { photos, voice } } — для значка в календаре
  ymLastSync: 'md.ymLastSync', // время последней синхронизации с Яндекс Музыкой
}

const GLOBAL_KEYS = new Set([KEYS.bpmCache])

function readRaw(key) {
  try {
    const raw = localStorage.getItem(key)
    return raw == null ? undefined : JSON.parse(raw)
  } catch {
    return undefined
  }
}

let profileId = null
export const currentProfileId = () => profileId
export const JournalProfile = createContext(null)
export const useJournalIdentity = () => useContext(JournalProfile)
export const useCurrentProfileId = () => useJournalIdentity()?.user.id

export function setJournalProfile(id) {
  profileId = id
}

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

function subscribe(key, cb) {
  if (!listeners.has(key)) listeners.set(key, new Set())
  listeners.get(key).add(cb)
  return () => listeners.get(key).delete(cb)
}

// Значение из localStorage, общее для всех компонентов.
// fallback должен быть стабильным (константа вне компонента).
export function useStored(key, fallback) {
  const id = useCurrentProfileId()
  const value = useSyncExternalStore(
    useCallback((cb) => subscribe(key, cb), [key]),
    () => read(key, fallback, id),
  )
  const set = useCallback((v) => setStored(key, v, fallback, { id }), [key, fallback, id])
  return [value, set]
}

export const EMPTY_OBJ = Object.freeze({})
export const EMPTY_ARR = Object.freeze([])
