import { useEffect, useRef, useState } from 'react'
import { Button, CloseButton, Group, Loader, Stack, Text } from '@mantine/core'
import { confirmDelete } from '../lib/confirm.js'
import { useDayMedia, useObjectUrls } from '../hooks/useDayMedia.js'
import { useVoiceRecorder } from '../hooks/useVoiceRecorder.js'
import { useSpeechDictation } from '../hooks/useSpeechDictation.js'
import { newId } from '../lib/media.js'

const timeOf = (ts) => new Date(ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })

// Голосовые записи дня. Одна кнопка: аудио сохраняется в списке,
// а распознанная речь (где браузер это умеет) сразу дописывается в заметку через onTranscript.
// Фразы расшифровки запоминаются в записи (transcript), чтобы при её удалении убрать их из заметки
// через onRemoveTranscript.
export default function VoiceNotes({ date, onTranscript, onRemoveTranscript }) {
  const { items, update } = useDayMedia('voice', date)
  const urls = useObjectUrls(items)
  const [saveError, setSaveError] = useState(null)
  const transcribeRef = useRef(false)
  // Текущая запись: распознанные фразы и id, когда аудио уже сохранено.
  const sessionRef = useRef(null)

  const saveFailed = () => setSaveError('Не удалось сохранить запись — возможно, в браузере закончилось место')

  const recorder = useVoiceRecorder((blob) => {
    const session = sessionRef.current
    const id = newId()
    update((list) => [...list, { id, blob, createdAt: Date.now(), transcript: [...(session?.phrases || [])] }])
      .then(() => {
        if (session) session.savedId = id
      })
      .catch(saveFailed)
  })

  const speech = useSpeechDictation((phrase) => {
    onTranscript(phrase)
    const session = sessionRef.current
    if (!session) return
    session.phrases.push(phrase)
    // Фраза распознана уже после сохранения аудио — дописываем её в сохранённую запись.
    if (session.savedId) {
      const phrases = [...session.phrases]
      update((list) => list.map((x) => (x.id === session.savedId ? { ...x, transcript: phrases } : x))).catch(saveFailed)
    }
  })

  // Распознавание в Chrome иногда само останавливается на паузе — перезапускаем, пока идёт запись.
  useEffect(() => {
    if (recorder.recording && transcribeRef.current && !speech.listening && !speech.error) speech.start()
  }, [recorder.recording, speech])

  const start = async () => {
    setSaveError(null)
    sessionRef.current = { phrases: [], savedId: null }
    const ok = await recorder.start()
    transcribeRef.current = ok && speech.supported
    if (transcribeRef.current) speech.start()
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
    await update((list) => list.filter((x) => x.id !== id))
    if (phrases.length) onRemoveTranscript?.(phrases)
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

      {items.length > 0 && (
        <Stack gap={4} className="voice-list">
          {items.map((v) => (
            <Group key={v.id} gap="xs" wrap="nowrap">
              <Text c="dimmed" className="time">
                {timeOf(v.createdAt)}
              </Text>
              {urls.get(v.id) && <audio controls src={urls.get(v.id)} preload="metadata" />}
              <CloseButton size="sm" c="red" onClick={() => remove(v.id)} aria-label="Удалить запись" />
            </Group>
          ))}
        </Stack>
      )}
    </Stack>
  )
}
