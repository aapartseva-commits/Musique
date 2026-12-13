import { useCallback, useEffect, useRef, useState } from 'react'
import { Paper, Text, Textarea, Title, Transition } from '@mantine/core'
import { KEYS, useStored, EMPTY_OBJ } from '../lib/storage.js'
import PhotoCarousel from './PhotoCarousel.jsx'
import VoiceNotes from './VoiceNotes.jsx'

const append = (text, phrase) => {
  const base = (text || '').trimEnd()
  return base ? `${base} ${phrase}` : capitalize(phrase)
}

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1)

// Убирает из текста фразы расшифровки (с последнего вхождения, вместе с пробелом перед ней).
// Фразу, которую пользователь потом исправил, найти нельзя — она остаётся.
const removePhrases = (text, phrases) => {
  let t = text || ''
  for (const phrase of [...phrases].reverse()) {
    if (!phrase) continue
    let i = t.lastIndexOf(phrase)
    if (i < 0) i = t.lastIndexOf(capitalize(phrase))
    if (i < 0) continue
    let before = t.slice(0, i)
    let after = t.slice(i + phrase.length)
    if (before.endsWith(' ')) before = before.slice(0, -1)
    else if (after.startsWith(' ')) after = after.slice(1)
    t = before + after
  }
  return t.trim() ? t : ''
}

// Отметка «Сохранено ✓»: через delay после последнего изменения, видна 2 секунды.
function useSavedFlash() {
  const [visible, setVisible] = useState(false)
  const timers = useRef([])
  const clear = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }
  useEffect(() => clear, [])
  return [
    visible,
    useCallback((delay = 600) => {
      clear()
      setVisible(false)
      timers.current.push(
        setTimeout(() => {
          setVisible(true)
          timers.current.push(setTimeout(() => setVisible(false), 2000))
        }, delay),
      )
    }, []),
  ]
}

// Заметка дня: фото, текст (сохраняется автоматически) и голосовые записи с расшифровкой.
export default function DayNote({ date }) {
  const [notes, setNotes] = useStored(KEYS.notes, EMPTY_OBJ)
  const [savedVisible, flashSaved] = useSavedFlash()
  const text = notes[date] || ''

  const setText = useCallback(
    (fn) =>
      setNotes((prev) => {
        const nextText = typeof fn === 'function' ? fn(prev[date]) : fn
        const next = { ...prev }
        if (nextText) next[date] = nextText
        else delete next[date]
        return next
      }),
    [setNotes, date],
  )

  const onTranscript = useCallback(
    (phrase) => {
      setText((t) => append(t, phrase))
      flashSaved(0)
    },
    [setText, flashSaved],
  )

  const onRemoveTranscript = useCallback(
    (phrases) => {
      setText((t) => removePhrases(t, phrases))
      flashSaved(0)
    },
    [setText, flashSaved],
  )

  return (
    <Paper withBorder className="card">
      <Title order={2} size="h3" mb="sm">
        Заметка дня
      </Title>
      <PhotoCarousel date={date} />

      <Textarea
        mt="sm"
        variant="default"
        className="note-text"
        value={text}
        onChange={(e) => {
          setText(e.currentTarget.value)
          flashSaved()
        }}
        placeholder="Что сегодня произошло?"
        autosize
        minRows={8}
      />
      <div className="note-status" aria-live="polite">
        <Transition mounted={savedVisible} transition="fade" duration={200}>
          {(styles) => (
            <Text size="sm" c="green" className="saved" style={styles}>
              Сохранено ✓
            </Text>
          )}
        </Transition>
      </div>

      <Title order={3} size="h6" mt="md" mb="xs">
        Голосовые записи
      </Title>
      <VoiceNotes date={date} onTranscript={onTranscript} onRemoveTranscript={onRemoveTranscript} />
    </Paper>
  )
}
