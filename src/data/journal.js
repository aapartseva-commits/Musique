import { useCallback, useMemo } from 'react'
import { getStored, setStored, useStored, KEYS, EMPTY_ARR, EMPTY_OBJ } from '../lib/storage.js'
import { excludeDemoHistory } from '../lib/history.js'

export { useJournalIdentity } from '../lib/storage.js'

// Контракт дневника для экранов. Подробности локального хранения остаются за этим слоем.
function useMusicJournal() {
  const [storedHistory] = useStored(KEYS.history, EMPTY_OBJ)
  const [storedStart] = useStored(KEYS.historyStart, null)
  const [manual, updateManual] = useStored(KEYS.manualTracks, EMPTY_ARR)
  const history = useMemo(() => excludeDemoHistory(storedHistory), [storedHistory])
  const historyStart = history === storedHistory ? storedStart : firstHistoryDay(history)
  return { history, historyStart, manual, updateManual }
}

const firstHistoryDay = (history) => Object.keys(history).sort()[0] ?? null

export function useDayJournal(day) {
  const { history, historyStart, manual, updateManual } = useMusicJournal()
  const [choices, updateChoices] = useStored(KEYS.songOfDay, EMPTY_OBJ)
  const [bpmCache] = useStored(KEYS.bpmCache, EMPTY_OBJ)

  const chooseSong = (key) => updateChoices((previous) => {
    const next = { ...previous }
    if (key) next[day] = key
    else delete next[day]
    return next
  })
  const addManualTrack = (track) => updateManual((previous) => [...previous, track])
  const removeManualTrack = (id) => updateManual((previous) => previous.filter((track) => track.id !== id))

  return { history, historyStart, manual, bpmCache, chosenSong: choices[day], chooseSong, addManualTrack, removeManualTrack }
}

export function useCalendarJournal() {
  const { history, historyStart, manual } = useMusicJournal()
  const [notes] = useStored(KEYS.notes, EMPTY_OBJ)
  const [mediaCounts] = useStored(KEYS.mediaCounts, EMPTY_OBJ)
  return { history, historyStart, manual, notes, mediaCounts }
}

export function useJournalSyncInfo() {
  const { history, historyStart } = useMusicJournal()
  const [lastSync] = useStored(KEYS.ymLastSync, null)
  return { historyStart, lastSync, daysCount: Object.keys(history).length }
}

export function useJournalNote(day) {
  const [notes, updateNotes] = useStored(KEYS.notes, EMPTY_OBJ)
  const updateText = useCallback(
    (change) => updateNotes((previous) => {
      const text = typeof change === 'function' ? change(previous[day]) : change
      const next = { ...previous }
      if (text) next[day] = text
      else delete next[day]
      return next
    }),
    [day, updateNotes],
  )
  return { text: notes[day] || '', updateText }
}

export function saveHistoryDays(days) {
  setStored(KEYS.history, (previous) => ({ ...previous, ...days }), EMPTY_OBJ)
  const historyStart = firstHistoryDay(excludeDemoHistory(getStored(KEYS.history, EMPTY_OBJ)))
  if (historyStart) setStored(KEYS.historyStart, historyStart)
  setStored(KEYS.ymLastSync, new Date().toISOString())
}

export const readBpmCache = () => getStored(KEYS.bpmCache, EMPTY_OBJ)

export function saveTrackBpm(trackId, bpm) {
  setStored(KEYS.bpmCache, (previous) => ({ ...previous, [trackId]: bpm }), EMPTY_OBJ)
}
