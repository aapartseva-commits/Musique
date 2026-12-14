import { useEffect, useMemo, useState } from 'react'
import { journalClient } from './accounts.js'
import { assertActive, ownerTable, result } from './cloud.js'
import { useJournal } from './journal.js'

const columns = 'id,day,kind,bucket_id,object_path,mime_type,position,transcript,status,created_at'
const empty = Object.freeze([])

const sameFile = (row, file, day, kind) => row?.day === day && row.kind === kind && row.mime_type === file.blob.type

async function reserve(identity, day, kind, file) {
  const table = ownerTable(identity, 'media_items')
  const owner = identity.user.id
  const found = await result(table.select(columns).eq('user_id', owner).eq('id', file.id).maybeSingle())
  if (found) {
    if (!sameFile(found, file, day, kind) || found.status === 'deleting') throw new Error('Запись уже изменилась')
    return found
  }

  let position = null
  if (kind === 'photo') {
    const slots = await result(table.select('position').eq('user_id', owner).eq('day', day).eq('kind', kind))
    const used = new Set(slots.map((row) => row.position))
    position = Array.from({ length: 10 }, (_, index) => index).find((index) => !used.has(index))
    if (position == null) throw new Error('На этот день уже выделено место для 10 фото')
  }

  return result(table.insert({
    user_id: owner, id: file.id, day, kind, position, object_path: `${owner}/${day}/${file.id}`,
    mime_type: file.blob.type, transcript: file.transcript ?? [], created_at: new Date(file.createdAt).toISOString(),
  }).select(columns).single())
}

export function useDayMedia(kind, day) {
  const { identity, data, updateMediaRow } = useJournal()
  const records = useMemo(() => data.media.filter((row) => row.kind === kind && row.day === day)
    .sort((a, b) => kind === 'photo' ? a.position - b.position : a.created_at.localeCompare(b.created_at)), [data.media, day, kind])
  const [files, setFiles] = useState({})
  const [loadError, setLoadError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let alive = true
    const missing = records.filter((row) => !files[row.id] && row.status === 'ready')
    if (!missing.length) return
    Promise.allSettled(missing.map(async (row) => [
      row.id, await result(journalClient(identity).storage.from(row.bucket_id).download(row.object_path)),
    ])).then((results) => {
      if (!alive) return
      const downloaded = Object.fromEntries(results.flatMap((item) => item.status === 'fulfilled' ? [item.value] : []))
      if (Object.keys(downloaded).length) setFiles((previous) => ({ ...previous, ...downloaded }))
      if (results.some((item) => item.status === 'rejected')) setLoadError(true)
    })
    return () => { alive = false }
  }, [records, identity, attempt]) // eslint-disable-line react-hooks/exhaustive-deps

  const items = useMemo(() => records.map((row) => ({
    id: row.id, createdAt: row.created_at, status: row.status, transcript: row.transcript, blob: files[row.id],
  })), [records, files])

  const add = async (file) => {
    const row = await reserve(identity, day, kind, file)
    if (row.status === 'ready') {
      assertActive(identity)
      setFiles((previous) => ({ ...previous, [row.id]: file.blob }))
      updateMediaRow(row.id, row)
      return row
    }
    const storage = journalClient(identity).storage.from(row.bucket_id)
    await result(storage.upload(row.object_path, file.blob, { contentType: file.blob.type, upsert: true }))
    const table = ownerTable(identity, 'media_items')
    const owner = identity.user.id
    let saved = await result(table.update({
      status: 'ready', transcript: file.transcript ?? [],
    }).eq('user_id', owner).eq('id', file.id).eq('status', 'pending').select(columns).maybeSingle())
    if (!saved) {
      saved = await result(table.select(columns).eq('user_id', owner).eq('id', file.id).maybeSingle())
      if (!saved || saved.status === 'deleting') {
        await result(storage.remove([row.object_path]))
        throw new Error('Файл был удалён во время загрузки')
      }
      if (saved.status !== 'ready') throw new Error('Загрузка файла ещё не завершена')
    }
    assertActive(identity)
    setFiles((previous) => ({ ...previous, [row.id]: file.blob }))
    updateMediaRow(saved.id, saved)
    return saved
  }

  const saveTranscript = async (id, transcript) => {
    const saved = await result(ownerTable(identity, 'media_items').update({ transcript })
      .eq('user_id', identity.user.id).eq('id', id).eq('status', 'ready').select(columns).single())
    assertActive(identity)
    updateMediaRow(id, saved)
  }

  const remove = async (id) => {
    const owner = identity.user.id
    const table = ownerTable(identity, 'media_items')
    const row = await result(table.update({ status: 'deleting' }).eq('user_id', owner)
      .eq('id', id).select(columns).maybeSingle())
    if (row) {
      await result(journalClient(identity).storage.from(row.bucket_id).remove([row.object_path]))
      await result(table.delete().eq('user_id', owner).eq('id', id).eq('status', 'deleting'))
    }
    assertActive(identity)
    updateMediaRow(id, null)
  }

  return { items, add, remove, saveTranscript, loadError, retryLoad: () => {
    setLoadError(false)
    setAttempt((n) => n + 1)
  } }
}

export function useObjectUrls(items = empty) {
  const [urls, setUrls] = useState(() => new Map())
  useEffect(() => {
    const map = new Map(items.filter((item) => item.blob).map((item) => [item.id, URL.createObjectURL(item.blob)]))
    // URL принадлежит эффекту и освобождается при смене списка.
    // eslint-disable-next-line react/set-state-in-effect
    setUrls(map)
    return () => map.forEach((url) => URL.revokeObjectURL(url))
  }, [items])
  return urls
}
