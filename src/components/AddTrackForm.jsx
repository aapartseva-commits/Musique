import { useEffect, useRef, useState } from 'react'
import { Autocomplete, Button, Group, Loader, NumberInput, Paper, SimpleGrid, Stack, Text, TextInput } from '@mantine/core'
import { GENRE_SUGGESTIONS } from '../lib/genres.js'
import { parseTrackLink, SERVICE_LABELS } from '../lib/trackLinks.js'
import { useJournalIdentity } from '../data/journal.js'
import { fetchTrackMeta } from '../lib/trackMeta.js'
import { formatDuration } from '../lib/stats.js'

const EMPTY = { link: '', artist: '', title: '', duration: '', genre: '', bpm: '', autoFilled: [] }
const FIELD_NAMES = { artist: 'исполнитель', title: 'название', durationSec: 'длительность', genre: 'жанр', bpm: 'BPM' }
const REQUIRED = ['artist', 'title']

// 'м:сс' → секунды (от 0:10 до 20:00), иначе null
function parseDuration(value) {
  const m = /^(\d{1,2}):([0-5]\d)$/.exec(value.trim())
  if (!m) return null
  const sec = Number(m[1]) * 60 + Number(m[2])
  return sec >= 10 && sec <= 1200 ? sec : null
}

// Падежи названий сервисов, которые склоняются.
const FROM_SERVICE = { yandex: 'Яндекс Музыки', vk: 'VK Музыки' }
const IN_SERVICE = { yandex: 'Яндекс Музыке', vk: 'VK Музыке' }

export default function AddTrackForm({ date, onAdd }) {
  const identity = useJournalIdentity()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [lookup, setLookup] = useState({ state: 'idle', text: null }) // idle | loading | done | error
  const lookupId = useRef(0)
  const pendingId = useRef(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(false)

  const setValue = (field, value) => setForm((f) => ({
    ...f,
    [field]: value,
    autoFilled: f.autoFilled.filter((name) => name !== field),
  }))
  const fromEvent = (field) => (e) => setValue(field, e.currentTarget.value)

  const setLink = (link) => {
    lookupId.current++
    setLookup({ state: 'idle', text: null })
    setForm((previous) => {
      const next = { ...previous, link, autoFilled: [] }
      for (const field of previous.autoFilled) next[field] = ''
      return next
    })
  }

  // Автозаполнение: через полсекунды после ввода ссылки известного сервиса.
  useEffect(() => {
    const link = parseTrackLink(form.link)
    if (!link) return
    const id = ++lookupId.current
    let active = true
    const timer = setTimeout(async () => {
      setLookup({ state: 'loading', text: `Ищу данные трека в ${IN_SERVICE[link.service] || link.label}…` })
      try {
        const { meta, note } = await fetchTrackMeta(link, identity)
        if (!active || id !== lookupId.current) return
        const filled = Object.keys(meta)
        if (!filled.length) {
          setLookup({ state: 'done', text: note || `${link.label} не отдал данные трека — заполните поля сами.` })
          return
        }
        setForm((previous) => {
          if (previous.link !== form.link) return previous
          const suggestions = {
            artist: meta.artist,
            title: meta.title,
            duration: meta.durationSec ? formatDuration(meta.durationSec) : undefined,
            genre: meta.genre,
            bpm: meta.bpm,
          }
          const updates = Object.fromEntries(
            Object.entries(suggestions).filter(([field, value]) => previous[field] === '' && value),
          )
          return { ...previous, ...updates, autoFilled: Object.keys(updates) }
        })
        const missing = Object.keys(FIELD_NAMES).filter((k) => !filled.includes(k))
        const required = missing.filter((k) => REQUIRED.includes(k)).map((k) => FIELD_NAMES[k])
        const optional = missing.filter((k) => !REQUIRED.includes(k)).map((k) => FIELD_NAMES[k])
        setLookup({
          state: 'done',
          text:
            `Из ${FROM_SERVICE[link.service] || link.label}: ${filled.map((k) => FIELD_NAMES[k]).join(', ')}.` +
            (required.length ? ` Укажите сами: ${required.join(', ')}.` : '') +
            (optional.length ? ` По желанию: ${optional.join(', ')}.` : ''),
        })
      } catch {
        if (active && id === lookupId.current) setLookup({ state: 'error', text: `Не удалось получить данные из ${FROM_SERVICE[link.service] || link.label} — заполните поля сами.` })
      }
    }, 500)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [form.link, identity])

  const submit = async (e) => {
    e.preventDefault()
    if (saving) return
    const errs = {}
    const link = parseTrackLink(form.link)
    if (!link) errs.link = `Нужна ссылка на трек из сервиса: ${SERVICE_LABELS.join(', ')}`
    if (!form.artist.trim()) errs.artist = 'Укажите исполнителя'
    if (!form.title.trim()) errs.title = 'Укажите название'
    const durationSec = form.duration.trim() ? parseDuration(form.duration) : null
    if (form.duration.trim() && durationSec === null) errs.duration = 'Длительность в формате м:сс, от 0:10 до 20:00'
    const bpm = form.bpm === '' ? null : Number(form.bpm)
    if (bpm !== null && !(Number.isInteger(bpm) && bpm >= 30 && bpm <= 300)) errs.bpm = 'BPM — целое число от 30 до 300'
    setErrors(errs)
    if (Object.keys(errs).length) return

    pendingId.current ??= `m-${crypto.randomUUID()}`
    setSaving(true)
    setSaveError(false)
    try {
      await onAdd({
        id: pendingId.current, date, artist: form.artist.trim(), title: form.title.trim(),
        genre: form.genre.trim() || null, bpm, durationSec, url: link.url, service: link.service, serviceId: link.id,
      })
      close()
    } catch {
      setSaveError(true)
    } finally {
      setSaving(false)
    }
  }

  const close = () => {
    lookupId.current++
    pendingId.current = null
    setSaveError(false)
    setForm(EMPTY)
    setErrors({})
    setLookup({ state: 'idle', text: null })
    setOpen(false)
  }

  if (!open) {
    return (
      <Button variant="default" onClick={() => setOpen(true)}>
        + Добавить по ссылке
      </Button>
    )
  }

  const linkValid = Boolean(parseTrackLink(form.link))

  return (
    <Paper component="form" withBorder p="md" className="add-track" onSubmit={submit} noValidate>
      <fieldset disabled={saving} style={{ border: 0, padding: 0, minWidth: 0, margin: 0 }}><Stack gap="sm">
        <TextInput
          label="Ссылка на трек"
          withAsterisk
          description={SERVICE_LABELS.join(' · ')}
          placeholder="https://…"
          inputMode="url"
          value={form.link}
          onChange={(e) => setLink(e.currentTarget.value)}
          error={errors.link}
        />
        {linkValid && lookup.text && (
          <Group gap={6} wrap="nowrap" align="flex-start" className="lookup-status">
            {lookup.state === 'loading' && <Loader size="xs" mt={2} />}
            <Text size="sm" c={lookup.state === 'error' ? 'red' : 'dimmed'}>
              {lookup.text}
            </Text>
          </Group>
        )}
        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
          <TextInput label="Исполнитель" withAsterisk value={form.artist} onChange={fromEvent('artist')} error={errors.artist} />
          <TextInput label="Название" withAsterisk value={form.title} onChange={fromEvent('title')} error={errors.title} />
          <TextInput
            label="Длительность (м:сс)"
            placeholder="3:30"
            inputMode="numeric"
            value={form.duration}
            onChange={fromEvent('duration')}
            error={errors.duration}
          />
          <Autocomplete
            label="Жанр"
            data={GENRE_SUGGESTIONS}
            value={form.genre}
            onChange={(value) => setValue('genre', value)}
          />
          <NumberInput
            label="BPM"
            min={30}
            max={300}
            allowDecimal={false}
            clampBehavior="none"
            hideControls
            value={form.bpm}
            onChange={(value) => setValue('bpm', value)}
            error={errors.bpm}
          />
        </SimpleGrid>
        {saveError && <Text size="sm" c="red" role="alert">Не удалось сохранить трек. Введённые данные остались в форме.</Text>}
        <Group gap="xs">
          <Button loading={saving} type="submit" w={{ base: '100%', xs: 'auto' }}>
            {saveError ? 'Повторить сохранение' : 'Добавить'}
          </Button>
          <Button variant="subtle" type="button" onClick={close}>
            Отмена
          </Button>
        </Group>
      </Stack></fieldset>
    </Paper>
  )
}
