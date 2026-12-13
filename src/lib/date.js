const pad = (n) => String(n).padStart(2, '0')

// Ключ дня в локальном времени: 'ГГГГ-ММ-ДД'.
export const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(date, n) {
  const d = new Date(date)
  d.setDate(d.getDate() + n)
  return d
}

export const shiftKey = (key, n) => toKey(addDays(fromKey(key), n))

export const isValidKey = (key) => /^\d{4}-\d{2}-\d{2}$/.test(key) && toKey(fromKey(key)) === key

export const todayKey = () => toKey(new Date())

export const currentMonth = () => {
  const d = new Date()
  return { year: d.getFullYear(), month: d.getMonth() }
}

// Год показывается, только если он не текущий.
export const formatDayLong = (key) => {
  const d = fromKey(key)
  const sameYear = d.getFullYear() === new Date().getFullYear()
  return d.toLocaleDateString('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(sameYear ? {} : { year: 'numeric' }),
  })
}

export const formatDayShort = (key) => fromKey(key).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })

export const formatMonth =(year, month) => {
  const s = new Date(year, month, 1).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}
