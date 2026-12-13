// Ссылки на треки в стриминговых сервисах.
// parseTrackLink(url) → { service, label, url, id } | null

const SERVICES = [
  {
    service: 'yandex',
    label: 'Яндекс Музыка',
    // music.yandex.ru/album/<id>/track/<id> или music.yandex.ru/track/<id>
    re: /^https?:\/\/music\.yandex\.(?:ru|com|by|kz)\/(?:album\/\d+\/)?track\/(\d+)/i,
  },
  {
    service: 'spotify',
    label: 'Spotify',
    re: /^https?:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?track\/([A-Za-z0-9]+)/i,
  },
  {
    service: 'apple',
    label: 'Apple Music',
    // music.apple.com/<cc>/album/<slug>/<albumId>?i=<trackId> или music.apple.com/<cc>/song/<slug>/<trackId>
    re: /^https?:\/\/music\.apple\.com\/[a-z]{2}\/(?:album\/[^/]+\/\d+\?(?:.*&)?i=(\d+)|song\/[^/]+\/(\d+))/i,
  },
  {
    service: 'youtube',
    label: 'YouTube Music',
    re: /^https?:\/\/(?:music\.youtube\.com\/watch\?(?:.*&)?v=|(?:www\.|m\.)?youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/)([\w-]{6,})/i,
  },
  {
    service: 'deezer',
    label: 'Deezer',
    re: /^https?:\/\/(?:www\.)?deezer\.com\/(?:[a-z]{2}\/)?track\/(\d+)/i,
  },
  {
    service: 'soundcloud',
    label: 'SoundCloud',
    re: /^https?:\/\/(?:www\.|m\.)?soundcloud\.com\/([\w-]+\/[\w-]+)/i,
  },
  {
    service: 'vk',
    label: 'VK Музыка',
    re: /^https?:\/\/(?:m\.)?(?:vk\.com|vk\.ru|music\.vk\.com)\/(\S+)/i,
  },
  {
    service: 'zvuk',
    label: 'Звук',
    re: /^https?:\/\/(?:www\.)?zvuk\.com\/track\/(\d+)/i,
  },
]

export const SERVICE_LABELS = SERVICES.map((s) => s.label)

export const serviceLabel = (service) => SERVICES.find((s) => s.service === service)?.label || 'Ссылка'

export function parseTrackLink(input) {
  const raw = input.trim()
  for (const s of SERVICES) {
    const m = s.re.exec(raw)
    if (m) {
      const id = m.slice(1).find(Boolean)
      if (!id) continue
      return { service: s.service, label: s.label, url: raw.replace(/^http:/i, 'https:'), id }
    }
  }
  return null
}
