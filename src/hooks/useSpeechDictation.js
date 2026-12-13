import { useCallback, useEffect, useRef, useState } from 'react'

const Recognition = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null

// Диктовка через Web Speech API. onText получает каждую распознанную фразу.
export function useSpeechDictation(onText) {
  const [listening, setListening] = useState(false)
  const [error, setError] = useState(null)
  const recRef = useRef(null)
  const onTextRef = useRef(onText)

  useEffect(() => {
    onTextRef.current = onText
  }, [onText])

  useEffect(() => () => recRef.current?.abort(), [])

  const start = useCallback(() => {
    if (!Recognition || recRef.current) return
    setError(null)
    const rec = new Recognition()
    rec.lang = 'ru-RU'
    rec.continuous = true
    rec.interimResults = false
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) onTextRef.current(e.results[i][0].transcript.trim())
      }
    }
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') setError('Нет доступа к микрофону')
      else if (e.error !== 'aborted' && e.error !== 'no-speech') setError('Не удалось распознать речь')
    }
    rec.onend = () => {
      recRef.current = null
      setListening(false)
    }
    recRef.current = rec
    rec.start()
    setListening(true)
  }, [])

  const stop = useCallback(() => recRef.current?.stop(), [])

  return { supported: Boolean(Recognition), listening, error, start, stop }
}
