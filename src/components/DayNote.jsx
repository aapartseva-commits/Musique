import { Button, Paper, Text, Textarea, Title } from '@mantine/core'
import { useJournalNote } from '../data/journal.js'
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

export default function DayNote({ date }) {
  const { text, status, updateText, retry } = useJournalNote(date)
  const onTranscript = (phrase) => updateText((value) => append(value, phrase))
  const onRemoveTranscript = (phrases) => updateText((value) => removePhrases(value, phrases))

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
        onChange={(e) => updateText(e.currentTarget.value)}
        placeholder="Что сегодня произошло?"
        autosize
        minRows={8}
      />
      <div className="note-status" aria-live="polite">
        {(status === 'pending' || status === 'saving') && <Text size="sm" c="dimmed">Сохраняем…</Text>}
        {status === 'saved' && <Text size="sm" c="green">Сохранено ✓</Text>}
        {(status === 'error' || status === 'conflict') && (
          <>
            <Text size="sm" c="red">
              {status === 'conflict' ? 'Заметка изменилась в другой вкладке. Ваш текст остался в поле.' : 'Не удалось сохранить заметку. Текст остался в поле.'}
            </Text>
            <Button size="compact-sm" variant="subtle" onClick={() => retry(status === 'conflict')}>
              {status === 'conflict' ? 'Сохранить мою версию' : 'Повторить сохранение заметки'}
            </Button>
          </>
        )}
      </div>

      <Title order={3} size="h6" mt="md" mb="xs">
        Голосовые записи
      </Title>
      <VoiceNotes date={date} onTranscript={onTranscript} onRemoveTranscript={onRemoveTranscript} />
    </Paper>
  )
}
