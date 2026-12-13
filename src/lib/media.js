import { createStore, get, update } from 'idb-keyval'
import { KEYS, setStored, EMPTY_OBJ, currentProfileId } from './storage.js'

const mediaStore = createStore('keyval-store', 'keyval')

// Фото и голосовые записи хранятся в IndexedDB:
// 'p:<id профиля>:photos:ГГГГ-ММ-ДД' и 'p:<id профиля>:voice:ГГГГ-ММ-ДД' → [{ id, blob, createdAt }].
// Для новых записей id профиля берётся из Supabase Auth. Прежние ключи остаются в браузере.
export const mediaKey = (kind, dateKey, id = currentProfileId()) => `${id ? `p:${id}:` : ''}${kind}:${dateKey}`

export async function loadMedia(kind, dateKey, id = currentProfileId()) {
  return (await get(mediaKey(kind, dateKey, id), mediaStore)) || []
}

// Просим браузер не очищать хранилище сайта само при нехватке места (один раз за запуск).
// От очистки данных самим пользователем это не защищает.
let persistAsked = false
function askPersist() {
  if (persistAsked) return
  persistAsked = true
  navigator.storage?.persist?.().catch(() => {})
}

export async function updateMedia(kind, dateKey, change, id = currentProfileId()) {
  askPersist()
  let list
  await update(mediaKey(kind, dateKey, id), (previous) => {
    list = change(previous || [])
    return list
  }, mediaStore)
  setStored(
    KEYS.mediaCounts,
    (prev) => ({ ...prev, [dateKey]: { ...prev[dateKey], [kind]: list.length } }),
    EMPTY_OBJ,
    { id, fresh: true },
  )
  return list
}

export const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
