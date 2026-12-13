// Ссылка на трек Яндекс Музыки: music.yandex.(ru|com|by|kz)/album/<id>/track/<id>
const RE = /^(?:https?:\/\/)?(?:www\.)?music\.yandex\.(ru|com|by|kz)\/album\/(\d+)\/track\/(\d+)\/?(?:[?#].*)?$/i

export function parseYandexTrackLink(input) {
  const m = RE.exec(input.trim())
  if (!m) return null
  const [, tld, albumId, trackId] = m
  return {
    albumId,
    trackId,
    url: `https://music.yandex.${tld.toLowerCase()}/album/${albumId}/track/${trackId}`,
  }
}
