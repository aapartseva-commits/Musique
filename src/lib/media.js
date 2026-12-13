import { get, set } from 'idb-keyval'
import { KEYS, setStored, EMPTY_OBJ, currentProfileId } from './storage.js'

// Фото и голосовые записи хранятся в IndexedDB:
// 'p:<id профиля>:photos:ГГГГ-ММ-ДД' и 'p:<id профиля>:voice:ГГГГ-ММ-ДД' → [{ id, blob, createdAt }].
// Прежние версии хранили их без префикса профиля — они переносятся в первый профиль (src/lib/profiles.js).
export const mediaKey = (kind, dateKey, id = currentProfileId()) => `${id ? `p:${id}:` : ''}${kind}:${dateKey}`

export async function loadMedia(kind, dateKey) {
  return (await get(mediaKey(kind, dateKey))) || []
}

// Просим браузер не очищать хранилище сайта само при нехватке места (один раз за запуск).
// От очистки данных самим пользователем это не защищает.
let persistAsked = false
function askPersist() {
  if (persistAsked) return
  persistAsked = true
  navigator.storage?.persist?.().catch(() => {})
}

export async function saveMedia(kind, dateKey, list) {
  askPersist()
  await set(mediaKey(kind, dateKey), list)
  setStored(
    KEYS.mediaCounts,
    (prev) => ({ ...prev, [dateKey]: { ...prev[dateKey], [kind]: list.length } }),
    EMPTY_OBJ,
  )
}

export const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
