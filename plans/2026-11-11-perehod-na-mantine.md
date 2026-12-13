# План: переход интерфейса на Mantine

- **Дата:** 2026-11-11
- **Статус:** ✅ выполнен 2026-11-11; осталась ручная проверка записи голоса и свайпа карусели на телефоне. Подробности и результаты проверки — в PRD.md, «Ход работы», запись «переход интерфейса на Mantine».
- **Отличия от плана:**
  - колонке сетки дня добавлено `minmax(0, 1fr)`;
  - заголовок календаря — размер h3;
  - значки жанров на телефоне без жирного начертания и разрядки, «Класс.» → «Клас.»;
  - сервер разработки — на 5173: сервер пользователя на 5174 к моменту работы был остановлен.
- **Связано:** [PRD.md](../PRD.md) — раздел «Планы»

## Контекст
Пользователь решил перейти на библиотеку готовых компонентов Mantine перед этапом дизайна. Цель — заменить самописные кнопки, поля, карточки и т. п. компонентами Mantine.

Ограничения:
- не менять функции, тексты, сценарий и данные (localStorage, IndexedDB);
- не менять общую компоновку;
- ничего не добавлять.

## Доступность и совместимость (проверено `npm view`, 2026-11-11)
- `@mantine/core` / `@mantine/hooks` / `@mantine/modals` / `@mantine/carousel` — **9.8.0**.
  - Требуют `react` и `react-dom` ^19.2.0; в проекте 19.3.1, совместимо.
- `embla-carousel` и `embla-carousel-react` 8.6.0 — нужны для `@mantine/carousel` (≥ 8.0.0).
- `postcss-preset-mantine` 1.18.0, `postcss-simple-vars` 7.0.1 — рекомендуемая настройка PostCSS для Vite. Сейчас `postcss.config` в проекте нет.

## Зависимости
```
npm install @mantine/core @mantine/hooks @mantine/modals @mantine/carousel embla-carousel embla-carousel-react
npm install -D postcss postcss-preset-mantine postcss-simple-vars
```

**Не ставим:**
- `@mantine/dates` и `dayjs` — календарь остаётся своей сеткой, чтобы не менять компоновку;
- `@mantine/charts` — Recharts остаётся как есть;
- `@mantine/notifications` и `@mantine/form` — поведение не меняем;
- иконки — эмодзи и тексты остаются.

## Замена элементов

| Сейчас | Mantine | Где |
|---|---|---|
| `.btn` | `Button variant="default"` | везде |
| `.btn-primary` («Подключить…», «Добавить») | `Button` (filled) | Login, AddTrackForm |
| `.btn-link` («← Календарь», «Выйти», «Показать все», «Вернуть автоматический выбор», «Отмена») | `Button variant="subtle"` | Calendar, Day, TrackList, SongOfDay, AddTrackForm |
| `.btn-danger` («⏹ Остановить запись») | `Button color="red" variant="light"` | VoiceNotes |
| Стрелки ‹ › (месяц, день) | `ActionIcon variant="default"` с тем же символом и `aria-label` | Calendar, Day |
| Удаление ✕ (трек, голос) | `CloseButton` с теми же `aria-label` | TrackList, VoiceNotes |
| «📷 Добавить фото (n/10)» + «Обработка…» | `Button` с `loading`; текст тот же | PhotoCarousel |
| `.card` | `Paper withBorder radius="md" p="md"` | Day, DayNote |
| Заголовки h1–h3 | `Title order={1..3}` | все экраны |
| Поля формы трека (ссылка, исполнитель, название, длительность) | `TextInput` с `label` и `error` (тексты ошибок те же) | AddTrackForm |
| Время | `TextInput type="time"` | AddTrackForm |
| BPM | `NumberInput` (min 30, max 300, без дробей); пустое = не указано | AddTrackForm |
| Жанр с `<datalist>` | `Autocomplete data={GENRES}` (подсказки + свободный ввод — как сейчас) | AddTrackForm |
| «Заменить:» `<select>` | `Select` с `allowDeselect={false}`, `label="Заменить"` | SongOfDay |
| Текст заметки `<textarea>` | `Textarea autosize minRows={8}` | DayNote |
| «Сохранено ✓» (отметка выполнения) | `Text c="green"` внутри `Transition` (плавное появление); логика таймера та же | DayNote |
| Метка жанра в клетке календаря | `Badge size="xs" variant="light"` (полное и короткое название — как сейчас) | Calendar |
| Плашки «Жанр / Темп» | `Paper withBorder` + `Text size="xs" c="dimmed"` + `Text fw={700}` в `SimpleGrid cols={2}` | SummaryBadges |
| Подсказки `.hint`, `.muted`, `.label` | `Text size="sm" c="dimmed"` | везде |
| Ошибки `.error` | `Text size="sm" c="red"` | AddTrackForm, PhotoCarousel, VoiceNotes |
| «Расшифровываю в заметку…» | `Group`: `Loader size="xs"` + `Text` | VoiceNotes |
| `window.confirm(...)` при удалении | `modals.openConfirmModal` с теми же текстами вопроса, кнопки «Удалить» / «Отмена» | Day, PhotoCarousel, VoiceNotes |
| Карусель фото (scroll-snap, свои стрелки и точки) | `Carousel` из `@mantine/carousel`: `withIndicators`, `withControls`. Счётчик «2/5» и «Удалить» — поверх, как сейчас (`Badge`, `Button size="xs"`) | PhotoCarousel |
| Список треков `<ul>` | `Stack gap={0}` + строки `Group` с разделителем; ссылка «Яндекс Музыка ↗» — `Anchor` | TrackList |
| Строки голосовых записей | `Group` + нативный `<audio>` (в Mantine плеера нет) | VoiceNotes |
| Шапки (заголовок + кнопки) | `Group justify="space-between"` | Calendar, Day |
| Экран входа | `Stack align="center"` + `Title`, `Text`, `Button size="lg"` | Login |

## Что сознательно оставляем как есть
- **Компоновка:**
  - сетка экрана дня (`grid-template-areas`: на компьютере две колонки, на телефоне Итоги → Заметка → Треки);
  - CSS-сетка календаря, ширина страницы.
  Остаются в `index.css`, меняется только «оформление» внутри.
- **Логика и данные:**
  - `src/lib/*`, `src/data/*`, хуки (`useStored`, `useDayMedia`, `useVoiceRecorder`, `useSpeechDictation`, `useHashRoute`);
  - ключи `md.*` в localStorage и `photos:` / `voice:` в IndexedDB.
- **Тексты и поведение:** все строки интерфейса, порядок действий, правила проверки формы.
- **Другое:**
  - график на Recharts;
  - только светлая тема (`defaultColorScheme="light"`) — тёмная была бы новой функцией.

## Шаги
1. **Подготовка.**
   - Поставить зависимости.
   - Добавить `postcss.config.cjs` (`postcss-preset-mantine`, `postcss-simple-vars` с брейкпоинтами Mantine).
   - В `src/main.jsx`: импорт `@mantine/core/styles.css` и `@mantine/carousel/styles.css`, затем `index.css`; обернуть `App` в `MantineProvider` (тема: `primaryColor: 'indigo'` — близко к текущему `#4f46e5`, `defaultRadius: 'md'`, системный шрифт) и `ModalsProvider`.
   - Новый файл `src/lib/confirm.js`: `confirmDelete(text) → Promise<boolean>` на `modals.openConfirmModal`.
2. **Простые элементы:** Login, SummaryBadges, SongOfDay, TrackList, HourlyChart (только обёртка и подпись «мин»).
3. **Экраны:** Calendar (шапка, стрелки, клетки, `Badge`), Day (шапка, `Paper`, подтверждение удаления трека).
4. **Форма:** AddTrackForm (`TextInput`, `NumberInput`, `Autocomplete`, кнопки). Проверка полей и тексты ошибок не меняются.
5. **Заметка:** DayNote (`Textarea`, «Сохранено ✓»), VoiceNotes (кнопки, `Loader`, `CloseButton`, подтверждение), PhotoCarousel (`Carousel`, `Button loading`, подтверждение).
6. **Очистка `index.css`:** удалить стили, которые заменил Mantine (`.btn*`, `input/select/textarea`, `.card`, `.badge*`, `.carousel*`, `.dot`, `.track-list` и т. п.). Оставить переменные, каркас страниц, сетки календаря и дня, медиазапросы.
7. **Документы:**
   - PRD.md: «Технические решения» — Mantine 9 вместо «без библиотек» для интерфейса и карусели; «Планы» — статус; «Ход работы» — запись.
   - CLAUDE.md: правило «библиотека компонентов — Mantine; новые элементы интерфейса делать на ней».

## Риски
- **Размер сборки** вырастет (Mantine core + carousel, примерно +100–150 КБ gzip). Для локального демо не критично.
- **Подтверждение удаления станет асинхронным** (модальное окно вместо `window.confirm`). Логика удаления выполняется после ответа «Удалить».
- **Стили.** У Mantine свой сброс стилей: проверить, что сетки календаря и дня не «поплыли».

## Проверка
- `npm run lint`, `npm run build` без ошибок.
- **Данные из прошлой версии.** Во встроенном браузере на http://localhost:5174 до перехода войти, добавить трек, заметку, фото и голос (голос — подложить Blob), выбрать песню дня. После перехода всё на месте, ключи localStorage не изменились.
- **Повторить проверки PRD 1–3 и UX-плана:**
  - вход → сегодня;
  - «нет данных»;
  - сворачивание списка;
  - «Заменить» без дубля;
  - ошибки формы с теми же текстами;
  - «Сохранено ✓»;
  - фото с битым файлом;
  - удаление через модальное окно: «Отмена» не удаляет, «Удалить» удаляет.
- **Компоновка не изменилась:** на 375 px порядок Итоги → Заметка → Треки, без горизонтальной прокрутки; на компьютере две колонки.
- **Карусель:** свайп, стрелки и точки работают, счётчик меняется.
- **Вручную у пользователя:** запись голоса с расшифровкой, свайп на реальном телефоне.
