// День раньше начала сохранённой истории — данных о прослушиваниях нет.
export const isBeforeHistory = (dateKey, startKey) => Boolean(startKey) && dateKey < startKey

// Старые демо-записи остаются в браузере и пропускаются при чтении дневника.
export function excludeDemoHistory(history) {
  if (!history) return {}
  let visible = history
  for (const [day, plays] of Object.entries(history)) {
    const actual = plays.filter((play) => play.source !== 'demo' && !play.playedAt)
    if (actual.length === plays.length) continue
    if (visible === history) visible = { ...history }
    if (actual.length) visible[day] = actual
    else delete visible[day]
  }
  return visible
}
