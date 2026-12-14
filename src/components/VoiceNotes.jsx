import { useEffect, useRef, useState } from 'react'
import { Button, CloseButton, Group, Loader, Stack, Text } from '@mantine/core'
import { confirmDelete } from '../lib/confirm.js'
import { useDayMedia, useObjectUrls } from '../data/media.js'
import { useVoiceRecorder } from '../hooks/useVoiceRecorder.js'
import { useSpeechDictation } from '../hooks/useSpeechDictation.js'

const timeOf = (ts) => new Date(ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })

// Голосовые записи дня. Одна кнопка: аудио сохраняется в списке,
// а распознанная речь (где браузер это умеет) сразу дописывается в заметку через onTranscript.
// Фразы расшифровки запоминаются в записи (transcript), чтобы при её удалении убрать их из заметки
// через onRemoveTranscript.
export default function VoiceNotes({ date, onTranscript, onRemoveTranscript }) {
  const { items, add, remove: removeMedia, saveTranscript, loadError, retryLoad } = useDayMedia('voice', date)
  const urls = useObjectUrls(items)
  const [saveError, setSaveError] = useState(null)
  const [saving, setSaving] = useState(false)
  const [retryAction, setRetryAction] = useState(null)
  const transcribeRef = useRef(false)
  const startingRef = useRef(false)
  // Текущая запись: распознанные фразы и операция сохранения аудио.
  const sessionRef = useRef(null)

  const perform = async (operation, message) => {
    setSaveError(null)
    setRetryAction(null)
    setSaving(true)
    try {
      await operation()
    } catch {
      setSaveError(message)
      setRetryAction(() => () => perform(operation, message))
    } finally {
      setSaving(false)
    }
  }

  async function saveRecording(session) {
    const transcript = [...session.phrases]
    await add({ id: session.id, blob: session.blob, createdAt: session.createdAt, transcript })
    session.persisted = true
    // Поздно распознанные фразы сохраняются отдельно, без повторной загрузки аудио.
    if (session.phrases.length !== transcript.length) await saveTranscript(session.id, [...session.phrases])
  }

  const recorder = useVoiceRecorder((blob) => {
    const session = sessionRef.current
    if (!session) return
    session.blob = blob
    session.saving = perform(() => saveRecording(session), 'Не удалось сохранить запись.')
  })

  const speech = useSpeechDictation((phrase) => {
    onTranscript(phrase)
    const session = sessionRef.current
    if (!session) return
    session.phrases.push(phrase)
    if (session.saving) {
      session.saving = session.saving.then(() => {
        if (session.persisted) {
          return perform(() => saveTranscript(session.id, [...session.phrases]), 'Не удалось сохранить расшифровку.')
        }
      })
    }
  })

  // Распознавание в Chrome иногда само останавливается на паузе — перезапускаем, пока идёт запись.
  useEffect(() => {
    if (recorder.recording && transcribeRef.current && !speech.listening && !speech.error) speech.start()
  }, [recorder.recording, speech])

  const start = async () => {
    if (startingRef.current) return
    startingRef.current = true
    setSaveError(null)
    sessionRef.current = { id: crypto.randomUUID(), createdAt: Date.now(), phrases: [], saving: null, persisted: false }
    try {
      const ok = await recorder.start()
      transcribeRef.current = ok && speech.supported
      if (transcribeRef.current) speech.start()
    } finally {
      startingRef.current = false
    }
  }

  const stop = () => {
    transcribeRef.current = false
    speech.stop()
    recorder.stop()
  }

  const remove = async (id) => {
    const item = items.find((x) => x.id === id)
    const phrases = item?.transcript || []
    const question = phrases.length
      ? 'Удалить голосовую запись? Её расшифровка тоже уберётся из заметки.'
      : 'Удалить голосовую запись?'
    if (!(await confirmDelete(question))) return
    await perform(async () => {
      await removeMedia(id)
      if (phrases.length) onRemoveTranscript?.(phrases)
    }, 'Не удалось удалить запись.')
  }

  if (!recorder.supported) {
    return (
      <Text size="sm" c="dimmed">
        Запись голоса недоступна в этом браузере.
      </Text>
    )
  }

  const errorText = (text) => (
    <Text size="sm" c="red">
      {text}
    </Text>
  )

  return (
    <Stack gap="xs" className="voice">
      <Group gap="sm">
        <Button
          variant={recorder.recording ? 'default' : 'filled'}
          className={recorder.recording ? 'button-recording' : undefined}
          disabled={!recorder.recording && (saving || Boolean(retryAction))}
          onClick={recorder.recording ? stop : start}
        >
          {recorder.recording ? '⏹ Остановить запись' : '⏺ Записать голос'}
        </Button>
        {recorder.recording && speech.listening && (
          <Group gap={6}>
            <Loader size="xs" />
            <Text size="sm" c="dimmed">
              Расшифровываю в заметку…
            </Text>
          </Group>
        )}
      </Group>
      {!speech.supported && (
        <Text size="sm" c="dimmed">
          Расшифровка недоступна в этом браузере — сохранится только аудио.
        </Text>
      )}
      {recorder.error && errorText(recorder.error)}
      {speech.error && errorText(`Расшифровка: ${speech.error.toLowerCase()}. Аудио сохранится.`)}
      {saveError && errorText(saveError)}
      {retryAction && <Button variant="subtle" loading={saving} onClick={retryAction}>Повторить операцию с записью</Button>}
      {loadError && <Button variant="subtle" onClick={retryLoad}>Повторить загрузку аудио</Button>}

      {items.length > 0 && (
        <Stack gap={4} className="voice-list">
          {items.map((v) => (
            <Group key={v.id} gap="xs" wrap="nowrap">
              <Text c="dimmed" className="time">
                {timeOf(v.createdAt)}
              </Text>
              {v.status === 'pending' && <Text size="sm">Загрузка записи не завершена</Text>}
              {v.status === 'deleting' && <Text size="sm">Повторите удаление записи</Text>}
              {urls.get(v.id) && <audio controls src={urls.get(v.id)} preload="metadata" />}
              <CloseButton size="sm" c="red" disabled={saving} onClick={() => remove(v.id)} aria-label="Удалить запись" />
            </Group>
          ))}
        </Stack>
      )}
    </Stack>
  )
}
