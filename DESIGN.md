---
version: alpha
name: Musique
description: Светлый «редакторский» дневник с музыкальным акцентом — прохладные нейтральные тона, чёрные действия, светло-голубой только для музыки.
colors:
  primary: "#1C1C1E"
  on-primary: "#FFFFFF"
  secondary: "#6B6F76"
  accent: "#2B95D6"
  accent-light: "#8ACEF5"
  accent-soft: "#E6F4FD"
  accent-strong: "#0B6BA8"
  neutral: "#F4F6F8"
  surface: "#FFFFFF"
  surface-muted: "#ECEFF2"
  border: "#DFE3E8"
  on-surface: "#1C1C1E"
  error: "#C5221F"
  overlay: "#000000B3"
  success: "#1E7B3A"
typography:
  headline-lg:
    fontFamily: Manrope
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Manrope
    fontSize: 22px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Manrope
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.3
  title-song:
    fontFamily: Manrope
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: -0.01em
  body-lg:
    fontFamily: Manrope
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
  body-md:
    fontFamily: Manrope
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: Manrope
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.45
  label-md:
    fontFamily: Manrope
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.2
  label-sm:
    fontFamily: Manrope
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: 0.01em
  numeric:
    fontFamily: Manrope
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.4
    fontFeature: '"tnum"'
rounded:
  sm: 6px
  md: 10px
  lg: 16px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  2xl: 32px
  page-margin: 16px
  page-margin-desktop: 24px
  card-padding: 20px
  card-padding-mobile: 16px
  max-width: 1100px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-md}"
    rounded: "{rounded.md}"
    height: 44px
    padding: 18px
  button-primary-hover:
    backgroundColor: "#000000"
  button-secondary:
    backgroundColor: "{colors.surface-muted}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-md}"
    rounded: "{rounded.md}"
    height: 44px
  button-subtle:
    backgroundColor: transparent
    textColor: "{colors.on-surface}"
    typography: "{typography.label-md}"
  button-danger:
    backgroundColor: "{colors.surface-muted}"
    textColor: "{colors.error}"
    rounded: "{rounded.md}"
  icon-button:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.full}"
    size: 40px
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "{spacing.card-padding}"
  input:
    backgroundColor: "{colors.surface-muted}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-lg}"
    rounded: "{rounded.md}"
    height: 44px
  input-error:
    textColor: "{colors.error}"
  note-textarea:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-lg}"
    rounded: "{rounded.md}"
  chip-genre:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent-strong}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
  song-of-day:
    textColor: "{colors.on-surface}"
    typography: "{typography.title-song}"
  song-of-day-mark:
    backgroundColor: "{colors.accent-light}"
    rounded: "{rounded.full}"
  chart-bars:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.secondary}"
    rounded: "{rounded.sm}"
  calendar-day:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.numeric}"
    rounded: "{rounded.md}"
  calendar-day-today:
    textColor: "{colors.primary}"
  calendar-day-muted:
    backgroundColor: transparent
    textColor: "{colors.secondary}"
  photo-carousel:
    rounded: "{rounded.lg}"
  photo-overlay-badge:
    backgroundColor: "{colors.overlay}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
  modal:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: 24px
  saved-indicator:
    textColor: "{colors.success}"
    typography: "{typography.body-sm}"
  button-recording:
    backgroundColor: "{colors.surface-muted}"
    textColor: "{colors.error}"
    typography: "{typography.label-md}"
    rounded: "{rounded.md}"
    height: 44px
---

# Musique — дизайн-система

## Overview
Личный музыкальный дневник для вечернего итога дня. Ощущение — спокойная светлая тетрадь, в которой звучит музыка: прохладный светлый фон, много воздуха, крупные короткие заголовки (образцы Craft и буше). Музыка выделена одним лёгким светло-голубым акцентом; всё остальное нейтральное, чтобы интерфейс не спорил с фотографиями и текстом пользователя. Тема одна — светлая.

## Colors
- **Чернила (#1C1C1E, primary)** — основной текст и все действия: «Подключить Яндекс Музыку», «Добавить», «Записать голос».
- **Графит (#6B6F76, secondary)** — подписи, подсказки, время, приглушённые дни.
- **Небесный (#2B95D6, accent)** — только музыкальные данные: полосы диаграммы, отметки. Светло-голубой (#8ACEF5) — декоративные маркеры, например отметка песни дня; самый светлый (#E6F4FD) — фон значков жанра. Голубой текст — только оттенком accent-strong (#0B6BA8).
- **Светлый туман (#F4F6F8, neutral)** — фон страниц. Карточки и поля — белые (#FFFFFF) или «туманные» (#ECEFF2), рамки — #DFE3E8.
- **Красный (#C5221F)** — только ошибки, подтверждение удаления и идущая запись голоса.
- **Зелёный (#1E7B3A, success)** — только отметка «Сохранено ✓» у заметки.

## Typography
Один шрифт — **Manrope**: интерфейс, заголовки, цифры (время — с табличными цифрами) и текст заметки дня (body-lg, обычное начертание, без акцентного шрифта). Заголовки — 700, текст — 400, подписи и кнопки — 600. Регистр обычный.

## Layout
На телефоне одна колонка в порядке Итоги → Заметка → Треки; на компьютере две (итоги и треки | заметка), максимум 1100 px. Шкала отступов кратна 4 px. Поля страницы — 16 px на телефоне и 24 px на компьютере; внутри карточек — 16/20 px; между карточками — 16 px. Основные кнопки в формах на телефоне — во всю ширину.

## Elevation & Depth
Плоско. Иерархия — белые карточки на светло-сером фоне и тонкая рамка. Тень только у модальных окон: 0 8px 24px, 12 % чёрного. Поверх фото — полупрозрачные тёмные значки.

## Shapes
Мягко, но собранно: 10 px у кнопок, полей и клеток календаря; 16 px у карточек, карусели фото и модальных окон; полностью круглые — значки жанров, счётчик фото и кнопки-иконки (стрелки, крестики).

## Components
- **Кнопки:** основная — «чернила» с белым текстом; вторичная — «туман»; тихая — без фона; опасная — красный текст. Высота 44 px.
- **Экран входа** использует стандартные поля Mantine «Почта» и «Пароль». Сообщение об ошибке размещается над кнопкой «Войти». Во время проверки сессии показываются индикатор и текст «Проверяем вход…».
- **Поля ввода:** залиты «туманом», без рамки; ошибка — красная подпись под полем. Обязательное поле — маленькая звёздочка «чернилами» справа сверху у названия; у необязательных полей пометок нет.
- **Значок жанра:** голубой текст (accent-strong) на самом светлом голубом, «пилюля».
- **Песня дня:** title-song и маленькая светло-голубая отметка.
- **Диаграмма «Сколько раз звучали треки»:** горизонтальные полосы небесного цвета высотой 12 px со скруглением 6 px, длина — по числу прослушиваний; название трека слева, «×N» графитом справа; на телефоне название над полосой.
- **Календарь:** белые клетки; сегодня — рамка «чернилами»; нет данных — пунктир; будущее — 35 % непрозрачности.
- **Заметка:** Manrope body-lg 16/1.5 на белом.
- **Экран календаря:** название «Musique» сверху по центру (30 px, 700), «Настройки» — тихая кнопка слева, «Аккаунт» — тихая кнопка справа; отступ до строки месяца — 32 px на компьютере и планшете, 48 px на телефоне; кнопка «Сегодня» (вторичная) — по центру в самом низу экрана, отступ от края — поле страницы (16 px на телефоне, 24 px на компьютере).
- **Календарь, значок жанра:** по центру свободной части клетки, по вертикали и горизонтали; число дня и 📝 — вверху. Размер: на компьютере (от 900 px) — label-sm (12 px, высота 22 px), на планшете — 10 px, на телефоне (до 520 px) — 9 px с коротким названием жанра.
- **Карусель фото:** 4:5, скругление 16 px, точки и стрелки поверх, тёмные полупрозрачные значки.
- **Модальные окна:** белые, скругление 16 px, кнопка удаления — красная.
- **«Сохранено ✓»:** короткая зелёная подпись body-sm под заметкой, плавно появляется и исчезает.
- **Кнопка идущей записи** («⏹ Остановить запись»): красный текст на «тумане», та же форма и высота, что у остальных кнопок.

## Do's and Don'ts
- Do: одна основная (чёрная) кнопка на блок.
- Do: голубой — только для музыкальных данных; голубой текст — только accent-strong.
- Do: держать контраст WCAG AA (4,5:1 для текста, 3:1 для графики).
- Do: короткие заголовки; тексты интерфейса — как в PRD.
- Don't: нижний таб-бар, полки с горизонтальной прокруткой, обложки и аватары, маскоты, иллюстрации, градиенты.
- Don't: тени у карточек, второй (акцентный) шрифт, дополнительные акценты. Исключения: зелёный — только для «Сохранено ✓», красный — только для ошибок, удаления и идущей записи.
- Don't: тёмная тема и переключатель тем.
- Don't: переносить функции образцов — поиск, вход через соцсети, онбординг, чипы-фильтры.
