import { useRef, useState } from 'react'
import { Badge, Button, Stack, Text } from '@mantine/core'
import { Carousel } from '@mantine/carousel'
import { useDayMedia, useObjectUrls } from '../hooks/useDayMedia.js'
import { resizeImage } from '../lib/resizeImage.js'
import { newId } from '../lib/media.js'
import { confirmDelete } from '../lib/confirm.js'

const MAX_PHOTOS = 10

// Фото дня: карусель как пост в Инстаграме (свайп, стрелки, точки).
export default function PhotoCarousel({ date }) {
  const { items, update } = useDayMedia('photos', date)
  const urls = useObjectUrls(items)
  const [index, setIndex] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const emblaRef = useRef(null)
  const inputRef = useRef(null)

  const current = Math.min(index, Math.max(items.length - 1, 0))

  const addFiles = async (fileList) => {
    const files = [...fileList].filter((f) => f.type.startsWith('image/'))
    if (!files.length) return
    setError(null)
    setBusy(true)
    const messages = []
    try {
      const free = Math.max(MAX_PHOTOS - items.length, 0)
      if (files.length > free) messages.push(`Можно добавить не больше ${MAX_PHOTOS} фото за день`)
      const accepted = files.slice(0, free)
      // Каждое фото обрабатывается отдельно: неподдерживаемый файл не мешает остальным.
      const results = await Promise.allSettled(accepted.map((f) => resizeImage(f)))
      const blobs = results.filter((r) => r.status === 'fulfilled').map((r) => r.value)
      const failed = accepted.filter((_, i) => results[i].status === 'rejected').map((f) => f.name)
      if (failed.length) messages.push(`Не удалось добавить: ${failed.join(', ')}`)
      if (blobs.length) {
        await update((list) =>
          [...list, ...blobs.map((blob) => ({ id: newId(), blob, createdAt: Date.now() }))].slice(0, MAX_PHOTOS),
        )
      }
    } catch {
      messages.push('Не удалось сохранить фото — возможно, в браузере закончилось место')
    } finally {
      if (messages.length) setError(messages.join('. '))
      setBusy(false)
    }
  }

  const removeCurrent = async () => {
    const photo = items[current]
    if (!photo || !(await confirmDelete('Удалить это фото?'))) return
    await update((list) => list.filter((p) => p.id !== photo.id))
    const next = Math.max(current - 1, 0)
    setIndex(next)
    emblaRef.current?.scrollTo(next, true)
  }

  return (
    <Stack gap="xs" align="flex-start" className="photos">
      {items.length > 0 && (
        <div className="photo-carousel">
          <Carousel
            withControls={items.length > 1}
            withIndicators={items.length > 1}
            getEmblaApi={(api) => {
              emblaRef.current = api
            }}
            onSlideChange={setIndex}
            previousControlProps={{ 'aria-label': 'Предыдущее фото' }}
            nextControlProps={{ 'aria-label': 'Следующее фото' }}
            getIndicatorProps={(i) => ({ 'aria-label': `Фото ${i + 1}` })}
          >
            {items.map((p, i) => (
              <Carousel.Slide key={p.id}>
                <div className="photo-frame">
                  {urls.get(p.id) && <img src={urls.get(p.id)} alt={`Фото ${i + 1}`} />}
                </div>
              </Carousel.Slide>
            ))}
          </Carousel>
          <Badge className="photo-counter" variant="filled">
            {current + 1}/{items.length}
          </Badge>
          <Button
            className="photo-delete"
            size="compact-xs"
            radius="xl"
            onClick={removeCurrent}
            aria-label="Удалить фото"
          >
            Удалить
          </Button>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          addFiles(e.target.files)
          e.target.value = ''
        }}
      />
      <Button
        variant="default"
        loading={busy}
        onClick={() => inputRef.current?.click()}
        disabled={items.length >= MAX_PHOTOS}
      >
        📷 {busy ? 'Обработка…' : 'Добавить фото'} ({items.length}/{MAX_PHOTOS})
      </Button>
      {error && (
        <Text size="sm" c="red">
          {error}
        </Text>
      )}
    </Stack>
  )
}
