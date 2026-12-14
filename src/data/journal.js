import { createContext, createElement, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { journalClient } from './accounts.js'
import { assertActive, describeLoadError, ownerTable, result, rows } from './cloud.js'
import { mergeBpm, useBpmCache } from './bpmCache.js'

const Journal = createContext(null)
const noteColumns = 'day,body,revision'
const mediaColumns = 'id,day,kind,bucket_id,object_path,mime_type,position,transcript,status,created_at'
const byDay = (records, value = (row) => row) => Object.fromEntries(records.map((row) => [row.day, value(row)]))
const firstDay = (history) => Object.keys(history).sort()[0] ?? null
const manualTrack = (row) => ({
  id: row.id, date: row.day, service: row.service, serviceId: row.service_id, url: row.url,
  artist: row.artist, title: row.title, genre: row.genre, durationSec: row.duration_sec, bpm: row.bpm,
})
const play = (row) => ({
  id: row.id, trackId: row.track_id, artist: row.artist, title: row.title, genre: row.genre,
  durationSec: row.duration_sec, context: row.context, source: 'yandex',
})

async function loadJournal(identity) {
  const table = (name, columns, order, filter) => rows(identity, name, columns, order, filter)
  const [notes, manual, choices, days, plays, media, sync, bpm] = await Promise.all([
    table('daily_notes', noteColumns, ['day']),
    table('manual_tracks', 'id,day,service,service_id,url,artist,title,genre,duration_sec,bpm', ['id']),
    table('song_choices', 'day,track_key', ['day']),
    table('yandex_history_days', 'day', ['day']),
    table('yandex_plays', 'id,day,track_id,artist,title,genre,duration_sec,context', ['day', 'ordinal']),
    table('media_items', mediaColumns, ['id']),
    result(ownerTable(identity, 'yandex_sync_state').select('last_synced_at').eq('user_id', identity.user.id).maybeSingle()),
    rows(identity, 'bpm_cache', 'track_id,bpm', ['track_id'], undefined, true),
    result(ownerTable(identity, 'profiles').upsert({ user_id: identity.user.id }, { onConflict: 'user_id', ignoreDuplicates: true })),
  ])
  assertActive(identity)
  mergeBpm(Object.fromEntries(bpm.map((row) => [row.track_id, row.bpm])))
  const history = byDay(days, () => [])
  for (const row of plays) (history[row.day] ??= []).push(play(row))
  return { notes: byDay(notes), manual: manual.map(manualTrack), choices: byDay(choices, (row) => row.track_key),
    history, media, lastSync: sync?.last_synced_at ?? null }
}

async function writeNote(identity, day, text, expectedRevision, retry, overwrite) {
  const table = ownerTable(identity, 'daily_notes')
  const owner = identity.user.id
  if (retry) {
    const latest = await result(table.select(noteColumns).eq('user_id', owner).eq('day', day).maybeSingle())
    if (latest?.body === text) return latest
    if (latest?.revision !== expectedRevision && !overwrite) return null
    expectedRevision = latest?.revision
  }
  const values = { body: text, updated_at: new Date().toISOString() }
  return result(expectedRevision == null
    ? table.insert({ ...values, user_id: owner, day }).select(noteColumns).single()
    : table.update({ ...values, revision: expectedRevision + 1 })
      .eq('user_id', owner).eq('day', day).eq('revision', expectedRevision).select(noteColumns).maybeSingle())
}

export function JournalProvider({ identity, children }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [drafts, setDrafts] = useState({})
  const draftsRef = useRef(new Map())

  useEffect(() => {
    let active = true
    loadJournal(identity).then((loaded) => {
      if (!active) return
      setData(loaded)
      setError(null)
    }).catch((failure) => {
      if (active) setError(describeLoadError(failure))
    })
    return () => { active = false }
  }, [identity, loadAttempt])

  useEffect(() => {
    const pending = draftsRef.current
    return () => {
      for (const entry of pending.values()) clearTimeout(entry.timer)
      pending.clear()
    }
  }, [])

  const patch = useCallback((change) => setData((previous) => previous && change(previous)), [])

  function showDraft(day, entry, status) {
    entry.status = status
    setDrafts((previous) => ({ ...previous, [day]: { text: entry.text, status } }))
  }

  const saveNote = useCallback(function save(day, entry, retry = false, overwrite = false) {
    if (entry.request) return entry.request
    clearTimeout(entry.timer)
    showDraft(day, entry, 'saving')
    const text = entry.text
    async function write() {
      try {
        const saved = await writeNote(identity, day, text, entry.revision, retry, overwrite)
        if (!saved) {
          showDraft(day, entry, 'conflict')
          return
        }
        assertActive(identity)
        if (draftsRef.current.get(day) !== entry) return
        entry.revision = saved.revision
        patch((state) => ({ ...state, notes: { ...state.notes, [day]: saved } }))
        showDraft(day, entry, entry.text === text ? 'saved' : 'pending')
        if (entry.text !== text) entry.timer = setTimeout(() => save(day, entry), 450)
      } catch (failure) {
        if (draftsRef.current.get(day) === entry) showDraft(day, entry, failure?.code === '23505' ? 'conflict' : 'error')
      } finally {
        entry.request = null
      }
    }
    entry.request = write()
    return entry.request
  }, [identity, patch])

  const flushNotes = useCallback(async () => {
    for (const [day, entry] of draftsRef.current) {
      while (entry.request || entry.status === 'pending') {
        await (entry.request || saveNote(day, entry))
      }
    }
    return [...draftsRef.current.values()].every((entry) => entry.status === 'saved')
  }, [saveNote])

  const editNote = useCallback((day, change) => {
    const entries = draftsRef.current
    const saved = data.notes[day]
    const entry = entries.get(day) ?? { text: saved?.body ?? '', revision: saved?.revision }
    entries.set(day, entry)
    entry.text = typeof change === 'function' ? change(entry.text) : change
    clearTimeout(entry.timer)
    showDraft(day, entry, 'pending')
    entry.timer = setTimeout(() => saveNote(day, entry), 450)
  }, [data, saveNote])

  const retryNote = useCallback((day, overwrite) => {
    const entry = draftsRef.current.get(day)
    if (entry) return saveNote(day, entry, true, overwrite)
  }, [saveNote])

  const updateMediaRow = useCallback((id, row) => {
    setData((state) => state && ({
      ...state, media: row ? [...state.media.filter((item) => item.id !== id), row] : state.media.filter((item) => item.id !== id),
    }))
  }, [])

  const applySync = useCallback(({ history, lastSync }) => {
    setData((state) => state && ({ ...state, history: { ...state.history, ...history }, lastSync }))
  }, [])

  // Обработчики читают черновики только из событий и таймеров.
  // eslint-disable-next-line react/refs
  return createElement(Journal.Provider, { value: {
    identity, data, error, retryLoad: () => { setError(null); setLoadAttempt((n) => n + 1) },
    drafts, editNote, retryNote, flushNotes, patch, updateMediaRow, applySync,
  } }, children)
}

export function useJournal() {
  return useContext(Journal)
}

export const useJournalIdentity = () => useJournal().identity

export function useDayJournal(day) {
  const { identity, data, patch } = useJournal()
  const bpmCache = useBpmCache()
  const { history, manual, choices } = data
  const userId = identity.user.id

  const chooseSong = async (key) => {
    const table = ownerTable(identity, 'song_choices')
    await result(key
      ? table.upsert({ user_id: userId, day, track_key: key })
      : table.delete().eq('user_id', userId).eq('day', day))
    assertActive(identity)
    patch((state) => ({ ...state, choices: { ...state.choices, [day]: key } }))
  }

  const addManualTrack = async (track) => {
    await result(ownerTable(identity, 'manual_tracks').upsert({
      user_id: userId, id: track.id, day: track.date, service: track.service,
      service_id: track.serviceId, url: track.url, artist: track.artist, title: track.title,
      genre: track.genre, duration_sec: track.durationSec, bpm: track.bpm,
    }))
    assertActive(identity)
    patch((state) => ({ ...state, manual: [...state.manual.filter((row) => row.id !== track.id), track] }))
  }

  const removeManualTrack = async (id) => {
    const client = journalClient(identity)
    await result(client.rpc('remove_manual_track', { p_user_id: userId, p_id: id }))
    const saved = await result(ownerTable(identity, 'song_choices').select('track_key')
      .eq('user_id', userId).eq('day', day).maybeSingle())
    assertActive(identity)
    patch((state) => ({
      ...state, manual: state.manual.filter((track) => track.id !== id),
      choices: { ...state.choices, [day]: saved?.track_key ?? null },
    }))
  }

  return { history, historyStart: firstDay(history), manual, bpmCache, chosenSong: choices[day], chooseSong, addManualTrack, removeManualTrack }
}

export function useCalendarJournal() {
  const { data: { history, manual, notes, media } } = useJournal()
  const mediaCounts = {}
  for (const row of media) {
    if (row.status !== 'ready') continue
    const counts = (mediaCounts[row.day] ??= { photos: 0, voice: 0 })
    counts[row.kind === 'photo' ? 'photos' : 'voice']++
  }
  return { history, historyStart: firstDay(history), manual, notes: Object.fromEntries(Object.entries(notes).map(([day, row]) => [day, row.body])), mediaCounts }
}

export function useJournalSyncInfo() {
  const { data: { history, lastSync } } = useJournal()
  return { historyStart: firstDay(history), lastSync, daysCount: Object.keys(history).length }
}

export function useJournalNote(day) {
  const { data, drafts, editNote, retryNote } = useJournal()
  return {
    text: drafts[day]?.text ?? data.notes[day]?.body ?? '',
    status: drafts[day]?.status,
    updateText: (change) => editNote(day, change),
    retry: (overwrite) => retryNote(day, overwrite),
  }
}

async function saveHistoryToTables(identity, days, accountId) {
  // Старые схемы содержат таблицы, но не серверную функцию. Сначала записываем
  // все новые строки и только потом убираем лишние порядковые номера полученных дней.
  const owner = identity.user.id
  if (days.length) {
    await result(ownerTable(identity, 'yandex_history_days').upsert(
      days.map(({ day }) => ({ user_id: owner, day })),
      { onConflict: 'user_id,day', ignoreDuplicates: true },
    ))
    const plays = days.flatMap(({ day, plays }) => plays.map((row, ordinal) => ({
      ...row, user_id: owner, day, ordinal, id: `${day}-${ordinal}`,
    })))
    const size = 500
    for (let offset = 0; offset < plays.length; offset += size) {
      await result(ownerTable(identity, 'yandex_plays').upsert(plays.slice(offset, offset + size)))
    }
    for (const { day, plays } of days) {
      await result(ownerTable(identity, 'yandex_plays').delete()
        .eq('user_id', owner).eq('day', day).gte('ordinal', plays.length))
    }
  }
  const lastSync = new Date().toISOString()
  await result(ownerTable(identity, 'yandex_sync_state').upsert({
    user_id: owner, yandex_account_id: accountId, last_synced_at: lastSync,
  }))
  return lastSync
}

export async function saveHistoryDays(identity, days, accountId) {
  const client = journalClient(identity)
  let lastSync
  try {
    lastSync = await result(client.rpc('replace_yandex_history', {
      p_user_id: identity.user.id, p_days: days, p_account_id: accountId,
    }))
  } catch (error) {
    if (error?.code !== 'PGRST202') throw error
    lastSync = await saveHistoryToTables(identity, days, accountId)
  }
  assertActive(identity)
  const history = Object.fromEntries(days.map(({ day, plays }) => [
    day, plays.map((row, index) => play({ ...row, id: `${day}-${index}` })),
  ]))
  return { history, lastSync }
}
