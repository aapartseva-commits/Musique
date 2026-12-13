# Musique — архитектура и структура данных

## Обзор

**Musique** — React 19 + Vite приложение. Данные хранятся только в браузере (localStorage + IndexedDB). Серверной части и базы данных нет. Подключение к Яндекс Музыке работает только локально через `npm run dev` (посредник `dev/yandexProxy.js`).

## Стек

| Слой | Технология |
|---|---|
| Фреймворк | React 19 (JavaScript, без TypeScript) |
| Сборщик | Vite 8 |
| UI-библиотека | Mantine 9 (`@mantine/core`, `@mantine/hooks`, `@mantine/modals`, `@mantine/carousel`) |
| Кэробель фото | Embla + `embla-carousel-react` |
| Хранилище | `idb-keyval` (IndexedDB) |
| Шрифт | Manrope Variable (`@fontsource-variable/manrope`) |

## Структура проекта

```
Вайбкодинг/
├── src/
│   ├── main.jsx                      # Точка входа (MantineProvider, ModalsProvider)
│   ├── App.jsx                       # Роутинг, синхронизация с Яндекс Музыкой, управление профилями
│   ├── theme.js                      # Тема Mantine: цвета, типографика, радиусы по DESIGN.md
│   ├── index.css                     # Кастомные стили: раскладка экранов, сетка календаря, диаграмма
│   ├── screens/
│   │   ├── Login.jsx                 # Экран входа: email/телефон + пароль
│   │   ├── YandexConnect.jsx         # Подключение Яндекс Музыки (токен)
│   │   ├── Day.jsx                   # Экран дня: итоги, заметка, треки
│   │   ├── Calendar.jsx              # Календарь месяца
│   │   └── Settings.jsx              # Настройки: профиль, Яндекс Музыка, токен
│   ├── components/
│   │   ├── AccountMenu.jsx           # Меню «Аккаунт» (выпадающее Mantine Menu)
│   │   ├── AddTrackForm.jsx          # Форма добавления трека по ссылке
│   │   ├── DayNote.jsx               # Заметка дня: текст, автосохранение
│   │   ├── PhotoCarousel.jsx         # Карусель фото (Mantine Carousel)
│   │   ├── PlaysChart.jsx            # Диаграмма «×N» (полосы на CSS)
│   │   ├── SongOfDay.jsx             # Песня дня (выбор из списка)
│   │   ├── SummaryBadges.jsx         # Плашки: жанр и темп
│   │   ├── TrackList.jsx             # Список всех треков дня
│   │   ├── VoiceNotes.jsx            # Запись голоса + расшифровка
│   │   ├── YandexBanner.jsx          # Баннер статуса синхронизации
│   │   └── YandexToken.jsx           # UI ввода/замены токена
│   ├── hooks/
│   │   ├── useDayMedia.jsx           # Загрузка/сохранение фото и голоса (IndexedDB)
│   │   ├── useHashRoute.jsx          # Хеш-роутинг (#/day/..., #/calendar/...)
│   │   ├── useSpeechDictation.jsx    # Web Speech API (расшифровка голоса)
│   │   └── useVoiceRecorder.jsx      # MediaRecorder (запись аудио)
│   └── lib/
│       ├── storage.js                # localStorage wrapper с профилем (md.p.<id>.*, md.profiles)
│       ├── profiles.js               # Вход/выход, создание/переключение профилей
│       ├── media.js                  # IndexedDB обёртка (idb-keyval)
│       ├── yandex.js                 # Клиент посредника Яндекс Музыки
│       ├── stats.js                  # Расчёт итогов дня (песня, жанр, темп)
│       ├── bpm.js                    # BPM из Deezer + кэш в localStorage
│       ├── trackLinks.js             # Парсер ссылок 8 сервисов
│       ├── trackMeta.js              # Автозаполнение данных трека по ссылке
│       ├── genres.js                 # Жанр: код → русское название
│       ├── format.js                 # Форматирование: duration, plural, короткие жанры
│       ├── date.js                   # Даты: ГГГГ-ММ-ДД, toKey, addDays
│       ├── confirm.js                # Модальные подтверждения (Mantine modals)
│       ├── history.js                # isBeforeHistory(dateKey, startKey)
│       └── resizeImage.js            # Сжатие фото до 1600 px (canvas toBlob)
├── dev/
│   └── yandexProxy.js                # Посредник Яндекс Музыки (только npm run dev, localhost)
├── PRD.md                            # Требования, модель данных, планы, ход работы
├── DESIGN.md                         # Дизайн-система (YAML-токены + пояснения)
├── CLAUDE.md                         # Правила для AI-агента
├── AGENTS.md                         # Цикл работы, ritualы, проверяющие
├── HANDOFF.md                        # Памятка для перехода в новый чат
├── plans/                            # Согласованные планы (plans/ГГГГ-ММ-ДД-тема.md)
├── .claude/
│   ├── skills/                       # /new-plan, /ui-change, /verify, /work-log...
│   └── agents/                       # ux-reviewer, design-auditor, doc-keeper, secret-guard
├── package.json
└── vite.config.js
```

## Маршруты

| Хеш | Экран | Условия |
|---|---|---|
| `#/` | Вход (`Login`) | Нет активного профиля |
| `#/yandex` | Подключение (`YandexConnect`) | Профиль есть, но нет истории |
| `#/day/ГГГГ-ММ-ДД` | День (`Day`) | Профиль есть, есть история |
| `#/calendar/ГГГГ-ММ` | Календарь (`Calendar`) | Профиль есть |
| `#/settings` | Настройки (`Settings`) | Профиль есть |
| `#/add-account` | Вход для нового аккаунта (`Login {adding}`) | По кнопке «+ Добавить аккаунт» |

## Модель данных

### Ключи

| Контекст | Хранение | Ключи |
|---|---|---|
| Общие (все профили) | `localStorage` | `md.profiles`, `md.currentProfile`, `md.accounts`, `md.bpmCache` |
| Профиль | `localStorage` | `md.p.<id профиля>.history`, `md.p.<id профиля>.historyStart`, `md.p.<id профиля>.ymLastSync`, `md.p.<id профиля>.manualTracks`, `md.p.<id профиля>.songOfDay`, `md.p.<id профиля>.notes`, `md.p.<id профиля>.mediaCounts` |
| Профиль | IndexedDB | `p:<id профиля>:photos:ГГГГ-ММ-ДД`, `p:<id профиля>:voice:ГГГГ-ММ-ДД` |

> **`md.p.<id профиля>.<ключ>`** — ключи профиля физически лежат с префиксом `md.p.<id>`. В коде компоненты работают с короткими ключами (`md.history`), а перевод делает `src/lib/storage.js` (`physicalKey()`).

---

### Сущности

#### 1. Профиль

| Поле | Тип | Описание |
|---|---|---|
| `id` | `string` | Случайный уникальный ID (генерируется в `media.js:newId()`) |
| `kind` | `'email'` или `'phone'` | Способ входа |
| `login` | `string` | Нормализованный email (нижний регистр) или телефон (`+7...`) |
| `password` | `string` | Пароль (plain text, имитация) |
| `createdAt` | `number` | Timestamp создания |

**Хранение:** массив `md.profiles` (общий для браузера).

#### 2. Аутентификация

| Ключ | Тип | Описание |
|---|---|---|
| `md.currentProfile` | `string \| null` | ID текущего профиля (null = нет входа) |
| `md.accounts` | `string[]` | Список ID вошедших аккаунтов (меню «Аккаунт») |

#### 3. Прослушивания из Яндекс Музыки

| Ключ | Тип | Описание |
|---|---|---|
| `md.history` | `{ 'ГГГГ-ММ-ДД': Play[] }` | Ключ дня → массив прослушиваний |

**Объект прослушивания (`Play`):**

| Поле | Тип | Обязательно | Описание |
|---|---|---|---|
| `id` | `string` | Да | `ГГГГ-ММ-ДД-N` (порядковый номер) |
| `trackId` | `string` | Да | ID трека в Яндекс Музыке |
| `artist` | `string \| null` | Нет | Исполнитель |
| `title` | `string \| null` | Нет | Название (null → не учитывается в итогах) |
| `genre` | `string \| null` | Нет | Русское название жанра из `/genres` |
| `durationSec` | `number \| null` | Нет | Длительность, секунды |
| `context` | `string \| null` | Нет | Откуда слушали (альбом, плейлист) |
| `source` | `'yandex'` | Да | Источник |

**Хранение:** `md.p.<id>.history` в localStorage. Одна запись = одно прослушивание. Повторы трека за день — отдельные записи.

#### 4. Ручные треки

| Ключ | Тип | Описание |
|---|---|---|
| `md.manualTracks` | `ManualTrack[]` | Массив добавленных вручную треков |

**Объект ручного трека (`ManualTrack`):**

| Поле | Тип | Обязательно | Ограничение |
|---|---|---|---|
| `id` | `string` | Да | `m-...` (генерируется при добавлении) |
| `date` | `string` | Да | `ГГГГ-ММ-ДД` |
| `url` | `string` | Да | Ссылка на трек |
| `service` | `string` | Да | `yandex`, `spotify`, `apple`, `youtube`, `deezer`, `soundcloud`, `vk`, `zvuk` |
| `serviceId` | `string` | Да | ID в сервисе, из ссылки |
| `artist` | `string` | Да | Непустой (после trim) |
| `title` | `string` | Да | Непустой (после trim) |
| `durationSec` | `number \| null` | Нет | 10–1200 с (0:10–20:00) |
| `genre` | `string \| null` | Нет | Свободный текст |
| `bpm` | `number \| null` | Нет | 30–300, целое |

**Хранение:** `md.p.<id>.manualTracks`.

#### 5. Песня дня

| Ключ | Тип | Описание |
|---|---|---|
| `md.songOfDay` | `{ 'ГГГГ-ММ-ДД': string }` | День → ключ трека (`ya:<trackId>` или `<service>:<serviceId>`) |

Нет записи → песня дня выбирается автоматически (самый частый трек).

#### 6. Заметка дня

| Ключ | Тип | Описание |
|---|---|---|
| `md.notes` | `{ 'ГГГГ-ММ-ДД': string }` | День → текст заметки |

Пустой текст не хранится (ключ удаляется).

#### 7. Фото дня (IndexedDB)

| Ключ | Тип | Описание |
|---|---|---|
| `p:<id>:photos:ГГГГ-ММ-ДД` | `Photo[]` | Массив фотографий |

**Объект фото (`Photo`):**

| Поле | Тип | Описание |
|---|---|---|
| `id` | `string` | Уникальный ID |
| `blob` | `Blob` | JPEG, ~1600 px по длинной стороне |
| `createdAt` | `number` | Время добавления, ms |

Максимум 10 фото на день.

#### 8. Голосовые записи (IndexedDB)

| Ключ | Тип | Описание |
|---|---|---|
| `p:<id>:voice:ГГГГ-ММ-ДД` | `VoiceNote[]` | Массив записей |

**Объект голосовой записи (`VoiceNote`):**

| Поле | Тип | Описание |
|---|---|---|
| `id` | `string` | Уникальный ID |
| `blob` | `Blob` | Аудио (MediaRecorder, обычно `audio/webm`) |
| `createdAt` | `number` | Время записи, ms |
| `transcript` | `string[]` | Массив фраз расшифровки (Web Speech API) |

Расшифровка дописывается в текст заметки дня. При удалении записи её `transcript` убирается из заметки.

#### 9. Служебные ключи

| Ключ | Тип | Описание |
|---|---|---|
| `md.historyStart` | `string` | Самый ранний день истории (`ГГГГ-ММ-ДД`). Раньше → «нет данных» |
| `md.ymLastSync` | `string` | Время последней синхронизации (ISO, видно в настройках) |
| `md.bpmCache` | `{ string: number }` | BPM из Deezer (`trackId: BPM`). 0 = не найден |
| `md.mediaCounts` | `{ 'ГГГГ-ММ-ДД': { photos: number, voice: number } }` | Счётчики для значка 📝 в календаре |

## Как связаны записи

```
Профиль (id)
 └─ Ключ дня (ГГГГ-ММ-ДД)
     ├─ md.history[день]        → прослушивания Яндекса ──┐
     ├─ md.manualTracks[date]  → ручные треки ───────────┤
     ├─ md.songOfDay[день]     → ключ трека ─────────────┤ ключ трека (ya:… / service:…)
     ├─ md.notes[день]         → текст + расшифровки голоса │
     ├─ IndexedDB photos:день  → фото                       │
     ├─ IndexedDB voice:день   → голосовые записи           │
     └─ md.mediaCounts[день]   → счётчики                   │
     └─ md.bpmCache[trackId]   → BPM (для треков Яндекса)  │
```

- Итоги дня вычисляются на лету в `src/lib/stats.js` из `history` и `manualTracks` этого дня. Готовые итоги нигде не хранятся.
- Прослушивания одного трека объединяются по `ya:<trackId>` → «×N». Ручной трек по ссылке Яндекс Музыки получает тот же ключ.
- В диаграмму и «всего N мин» ручные треки **не** попадают.
- BPM ручного трека хранится в нём самом; BPM трека Яндекса — в `md.bpmCache`.

## Жизненный цикл данных

### Создание профиля
1. Ввод email/телефона + пароль.
2. Если профиль не найден → создание нового с `password`, `createdAt: Date.now()`.
3. Если профиль найден → проверка `profile.password === password`.
4. Первый профиль получает данные прежних версий (перенос в `md.p.<id>.*`).

### Синхронизация с Яндекс Музыкой
- При загрузке страницы и при возвращении на вкладку (`visibilitychange`).
- Посредник `dev/yandexProxy.js` → `/api/ym/history` (последние ~10 дней), `/api/ym/genres`, `/api/ym/track?id=`.
- Дни, пришедшие от Яндекса, **перезаписываются целиком**. Старые дни сохраняются.
- `md.historyStart` и `md.ymLastSync` обновляются.

### Удаление
| Действие | Что удаляется |
|---|---|
| Удаление голосовой записи | Запись из IndexedDB + `transcript` из текста заметки |
| Удаление ручного трека | Запись из `md.manualTracks`; если был песней дня → снимает выбор |
| Удаление фото | Фото из IndexedDB |
| «Отключить» токен | Токен стирается из памяти сервера (к данным в браузере не относится) |
| Очистка данных сайта | **Всё удаляется** (экспорта нет) |
| `npm run dev` остановлен | Токен стирается из памяти сервера |

## Токен Яндекс Музыки

| Свойство | Значение |
|---|---|
| Вводит | Пользователь на странице `#/yandex` |
| Хранится | В памяти процесса Node (`globalThis`, ключ `Symbol.for('musique.yandexProxy')`) |
| Не хранится | В localStorage, IndexedDB, файлах, логах, ответах API |
| Переживает | Перезапуски Vite (если процесс жив) |
| Стирается | Кнопкой «Отключить», полной остановкой `npm run dev`, заменой токена |
| Безопасность | Только localhost; посредник проверяет `req.socket.remoteAddress` |

## Расчёт итогов дня

`src/lib/stats.js:summarizeDay(plays, chosenKey)` возвращает:

| Поле | Расчёт |
|---|---|
| `songOfDay` | Трек с макс. `playCount` (длительность → тайбрейк). Если `chosenKey` задан → трек с таким ключом. |
| `chart` | Топ-10 треков по `playCount`. |
| `totalMinutes` | Сумма `durationSec` всех треков / 60. |
| `genre` | Жанровая полоса (по секундам: прослушивания + ручные). |
| `tempo` | BPM: средний по всем трекам. `null` → «…», 0 → «—», <90 → «Медленный», 90–120 → «Средний», >120 → «Быстрый». |

### BPM
- Для треков Яндекса: `src/lib/bpm.js:bpmFor(track)` → Deezer JSONP, кэш `md.bpmCache`.
- Для ручных: хранится в `ManualTrack.bpm`.

## События

| Событие | Триггер |
|---|---|
| `hashchange` | Изменение `window.location.hash` → перерисовка через `useHashRoute` |
| `visibilitychange` | Возврат на вкладку → `runSync()` |
| `submit` формы | Создание/проверка профиля |
| `onChange` инпутов | Обновление состояния формы, сброс ошибки |
| `onRecorded` (voice) | Остановка MediaRecorder → `saveMedia` в IndexedDB |

## Форматирование

`src/lib/format.js:`
- `formatDuration(sec)` → `"4:05"` (минуты:секунды, 2 знака)
- `formatMinutes(sec)` → `"12 мин"` (с склонением)
- `plural(n, forms)` → `"1 трек", "2 трека", "5 треков"`
- `shortGenre(genre)` → `"Инди-рок"` → `"Инди"` (для календаря)

## Конфигурация

`vite.config.js`:
```js
plugins: [react(), yandexProxy()]
```
`yandexProxy()` — `apply: 'serve'` (только dev).

## Производительность

- Сборка: JS ~580 КБ (gzip 183), CSS ~266 КБ (gzip 42).
- Шрифты Manrope: 15–25 КБ на набор символов.
- Файлы шрифтов подключены через `@fontsource-variable/manrope`.

## Зависимости

```
dependencies:
  react: ^19.3.1
  react-dom: ^19.3.1
  @mantine/core: ^9.8.0
  @mantine/hooks: ^9.8.0
  @mantine/modals: ^9.8.0
  @mantine/carousel: ^9.8.0
  @fontsource-variable/manrope: ^5.3.0
  embla-carousel: ^8.6.0
  embla-carousel-react: ^8.6.0
  idb-keyval: ^6.3.0

devDependencies:
  vite: ^8.3.6
  @vitejs/plugin-react: ^6.1.2
  oxlint: ^1.90.0
  postcss: ^8.5.32
  postcss-preset-mantine: ^1.18.0
  postcss-simple-vars: ^7.0.1
```
