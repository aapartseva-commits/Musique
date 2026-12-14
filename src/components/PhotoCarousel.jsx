import { useRef, useState } from 'react'
import { Badge, Button, Stack, Text } from '@mantine/core'
import { Carousel } from '@mantine/carousel'
import { useDayMedia, useObjectUrls } from '../data/media.js'
import { resizeImage } from '../lib/resizeImage.js'
import { confirmDelete } from '../lib/confirm.js'

const MAX_PHOTOS = 10

// Фото дня: карусель как пост в Инстаграме (свайп, стрелки, точки).
export default function PhotoCarousel({ date }) {
  const { items, add, remove, loadError, retryLoad } = useDayMedia('photo', date)
  const urls = useObjectUrls(items)
  const [index, setIndex] = useState(0)
  const [retryFiles, setRetryFiles] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const emblaRef = useRef(null)
  const inputRef = useRef(null)

  const current = Math.min(index, Math.max(items.length - 1, 0))

  const upload = async (files) => {
    const failed = []
    for (const file of files) {
      try {
        await add(file)
      } catch {
        failed.push(file)
      }
    }
    setRetryFiles(failed)
    return failed.length
  }

  const addFiles = async (fileList) => {
    const files = [...fileList].filter((file) => file.type.startsWith('image/'))
    if (!files.length) return
    setError(null)
    setBusy(true)
    try {
      const free = Math.max(0, MAX_PHOTOS - items.length)
      const converted = await Promise.allSettled(files.slice(0, free).map(async (file) => ({
        id: crypto.randomUUID(), blob: await resizeImage(file), createdAt: Date.now(),
      })))
      const prepared = converted.flatMap((value) => value.status === 'fulfilled' ? [value.value] : [])
      const failed = await upload(prepared)
      const messages = []
      if (files.length > free) messages.push('Можно добавить не больше 10 фото за день.')
      if (prepared.length < converted.length) messages.push('Не удалось обработать часть фотографий.')
      if (failed) messages.push('Часть фотографий не сохранилась.')
      if (messages.length) setError(messages.join(' '))
    } finally {
      setBusy(false)
    }
  }

  const retryUpload = async () => {
    setBusy(true)
    const count = await upload(retryFiles)
    setError(count ? 'Не удалось сохранить фото. Попробуйте снова.' : null)
    setBusy(false)
  }

  const removeCurrent = async () => {
    const photo = items[current]
    if (!photo || !(await confirmDelete('Удалить это фото?'))) return
    setBusy(true)
    setError(null)
    try {
      await remove(photo.id)
      const next = Math.max(current, 0)
      setIndex(next)
      emblaRef.current?.scrollTo(next, true)
    } catch {
      setError('Не удалось удалить фото. Повторите удаление.')
    } finally {
      setBusy(false)
    }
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
                  {p.status === 'pending' && <Text size="sm">Загрузка фото не завершена. Эту запись можно удалить.</Text>}
                  {p.status === 'deleting' && <Text size="sm">Удаление фото не завершено. Повторите удаление.</Text>}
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
            disabled={busy}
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
        disabled={items.length >= MAX_PHOTOS || retryFiles.length > 0}
      >
        📷 {busy ? 'Обработка…' : 'Добавить фото'} ({items.length}/{MAX_PHOTOS})
      </Button>
      {loadError && <Button variant="subtle" onClick={retryLoad}>Повторить загрузку фото</Button>}
      {retryFiles.length > 0 && <Button variant="subtle" loading={busy} onClick={retryUpload}>Повторить сохранение фото</Button>}
      {error && (
        <Text size="sm" c="red">
          {error}
        </Text>
      )}
    </Stack>
  )
}
