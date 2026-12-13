import { useCallback, useEffect, useState } from 'react'
import { loadMedia, saveMedia } from '../lib/media.js'

// Пока данные дня не загрузились — один и тот же пустой список, иначе useObjectUrls
// получал бы новый массив на каждой отрисовке и уходил в бесконечный цикл обновлений.
const NO_ITEMS = Object.freeze([])

// Фото или голосовые записи дня из IndexedDB. kind: 'photos' | 'voice'
export function useDayMedia(kind, dateKey) {
  const [state, setState] = useState({ date: null, items: [] })

  useEffect(() => {
    let alive = true
    loadMedia(kind, dateKey).then((items) => alive && setState({ date: dateKey, items }))
    return () => {
      alive = false
    }
  }, [kind, dateKey])

  const update = useCallback(
    async (fn) => {
      const next = fn(await loadMedia(kind, dateKey))
      await saveMedia(kind, dateKey, next)
      setState({ date: dateKey, items: next })
    },
    [kind, dateKey],
  )

  const ready = state.date === dateKey
  return { items: ready ? state.items : NO_ITEMS, ready, update }
}

// Временные адреса для Blob-ов (картинки, аудио); освобождаются автоматически.
export function useObjectUrls(items) {
  const [urls, setUrls] = useState(() => new Map())
  useEffect(() => {
    const map = new Map(items.map((i) => [i.id, URL.createObjectURL(i.blob)]))
    // Адреса создаются и освобождаются в эффекте, чтобы корректно работать в StrictMode.
    // eslint-disable-next-line react/set-state-in-effect
    setUrls(map)
    return () => map.forEach((u) => URL.revokeObjectURL(u))
  }, [items])
  return urls
}
