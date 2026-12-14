import { useSyncExternalStore } from 'react'

let cache = Object.create(null)
const subscribers = new Set()
const subscribe = (listener) => {
  subscribers.add(listener)
  return () => subscribers.delete(listener)
}

export const readBpmCache = () => cache
export const useBpmCache = () => useSyncExternalStore(subscribe, readBpmCache)

export function mergeBpm(values) {
  cache = Object.assign(Object.create(null), cache, values)
  subscribers.forEach((listener) => listener())
}

export function saveTrackBpm(trackId, bpm) {
  mergeBpm({ [trackId]: bpm })
}
