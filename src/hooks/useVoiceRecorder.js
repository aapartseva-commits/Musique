import { useCallback, useEffect, useRef, useState } from 'react'

const supported =
  typeof window !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia) && typeof window.MediaRecorder !== 'undefined'

// Запись голоса через MediaRecorder. onRecorded получает готовый Blob.
export function useVoiceRecorder(onRecorded) {
  const [recording, setRecording] = useState(false)
  const [error, setError] = useState(null)
  const recorderRef = useRef(null)
  const onRecordedRef = useRef(onRecorded)

  useEffect(() => {
    onRecordedRef.current = onRecorded
  }, [onRecorded])

  useEffect(() => () => recorderRef.current?.stop(), [])

  // Возвращает true, если запись началась.
  const start = useCallback(async () => {
    if (!supported || recorderRef.current) return false
    setError(null)
    let stream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      setError('Нет доступа к микрофону')
      return false
    }
    const recorder = new MediaRecorder(stream)
    const chunks = []
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data)
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop())
      recorderRef.current = null
      setRecording(false)
      if (chunks.length) onRecordedRef.current(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }))
    }
    recorderRef.current = recorder
    recorder.start()
    setRecording(true)
    return true
  }, [])

  const stop = useCallback(() => recorderRef.current?.stop(), [])

  return { supported, recording, error, start, stop }
}
