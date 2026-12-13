import { createStore, get, promisifyRequest, update } from 'idb-keyval'
import { KEYS, setStored, EMPTY_OBJ, currentProfileId } from './storage.js'

const mediaStore = createStore('keyval-store', 'keyval')

// Фото и голосовые записи хранятся в IndexedDB:
// 'p:<id профиля>:photos:ГГГГ-ММ-ДД' и 'p:<id профиля>:voice:ГГГГ-ММ-ДД' → [{ id, blob, createdAt }].
// Прежние версии хранили их без префикса профиля — они переносятся в первый профиль (src/lib/profiles.js).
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

// Все старые записи переносятся одной транзакцией. Отмена при таймауте откатывает и запись, и удаление.
export function moveLegacyMedia(id, signal) {
  return mediaStore('readwrite', (store) => {
    signal.throwIfAborted()
    const transaction = store.transaction
    const abort = () => {
      try {
        transaction.abort()
      } catch {
        // Транзакция могла завершиться до обработки таймера.
      }
    }
    signal.addEventListener('abort', abort, { once: true })
    const done = promisifyRequest(transaction).finally(() => signal.removeEventListener('abort', abort))
    const scan = store.openCursor()
    scan.onsuccess = () => {
      const cursor = scan.result
      if (!cursor) return
      const match = typeof cursor.key === 'string' && /^(photos|voice):(\d{4}-\d{2}-\d{2})$/.exec(cursor.key)
      if (!match) {
        cursor.continue()
        return
      }
      const target = mediaKey(match[1], match[2], id)
      const lookup = store.get(target)
      lookup.onsuccess = () => {
        const existing = lookup.result || []
        const ids = new Set(existing.map((item) => item.id))
        store.put([...cursor.value.filter((item) => !ids.has(item.id)), ...existing], target)
        cursor.delete()
        cursor.continue()
      }
    }
    return done
  })
}

export const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
