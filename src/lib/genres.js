// Жанры: коды Яндекс Музыки → короткие русские названия.
// Сначала своя таблица (короче и единообразнее), затем словарь из /genres, затем сам код.

const YM_GENRES = {
  rusrap: 'Русский рэп',
  foreignrap: 'Рэп',
  rap: 'Рэп',
  hiphop: 'Хип-хоп',
  ruspop: 'Русский поп',
  pop: 'Поп',
  kpop: 'K-pop',
  rusrock: 'Русский рок',
  rock: 'Рок',
  rnr: 'Рок-н-ролл',
  indie: 'Инди',
  'local-indie': 'Инди',
  rusindie: 'Инди',
  alternative: 'Альтернатива',
  postrock: 'Пост-рок',
  punk: 'Панк',
  posthardcore: 'Пост-хардкор',
  metal: 'Метал',
  electronics: 'Электроника',
  dance: 'Танцевальная',
  house: 'Хаус',
  techno: 'Техно',
  dnb: 'Драм-н-бейс',
  ambient: 'Эмбиент',
  lounge: 'Лаунж',
  rnb: 'R&B',
  soul: 'Соул',
  funk: 'Фанк',
  jazz: 'Джаз',
  blues: 'Блюз',
  classical: 'Классика',
  classicalmusic: 'Классика',
  soundtrack: 'Саундтреки',
  estrada: 'Эстрада',
  rusestrada: 'Эстрада',
  shanson: 'Шансон',
  folk: 'Фолк',
  reggae: 'Регги',
  country: 'Кантри',
  latinfolk: 'Латино',
  children: 'Детская',
  podcasts: 'Подкасты',
}

export function genreName(code, remote = {}) {
  if (!code) return null
  return YM_GENRES[code] || remote[code] || code
}

// Подсказки для поля «Жанр» в форме трека.
export const GENRE_SUGGESTIONS = [...new Set(Object.values(YM_GENRES))].sort((a, b) => a.localeCompare(b, 'ru'))
