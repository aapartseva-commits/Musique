import { Text } from '@mantine/core'

const TOP = 10

// Сколько раз за день звучал каждый трек: горизонтальные полосы, топ-10.
export default function PlaysChart({ trackPlays }) {
  if (trackPlays.length === 0) {
    return (
      <Text size="sm" c="dimmed">
        Из Яндекс Музыки за этот день ничего нет — только треки, добавленные вручную.
      </Text>
    )
  }
  const top = trackPlays.slice(0, TOP)
  const max = top[0].count
  const rest = trackPlays.length - top.length

  return (
    <div className="plays-chart" role="list">
      {top.map((t) => (
        <div key={t.key} className="plays-row" role="listitem">
          <Text size="sm" className="plays-label" title={`${t.artist} — ${t.title}`}>
            {t.artist} — {t.title}
          </Text>
          <div className="plays-bar-wrap">
            <div className="plays-bar" style={{ width: `${(t.count / max) * 100}%` }} />
            <Text size="sm" c="dimmed" className="plays-count">
              ×{t.count}
            </Text>
          </div>
        </div>
      ))}
      {rest > 0 && (
        <Text size="xs" c="dimmed" mt={4}>
          и ещё {rest} в списке треков ниже
        </Text>
      )}
    </div>
  )
}
