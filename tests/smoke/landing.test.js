import { test, expect } from '@playwright/test'

// Smoke-тест: открыть опубликованный сайт и проверить, что главная страница загрузилась.
// Без входа — нужен только видимый заголовок/форма логина.
// Адрес задаётся через SMOKE_URL (в CI передаётся вручную при запуске job).

test('главная страница загружена', async ({ page }) => {
  await page.goto('/')
  // Дождаться появления формы входа (title или email input)
  const heading = page.locator('text=Регистрация')
  const emailInput = page.locator('input[type="email"]')
  // Ожидаем что виден хотя бы один из ключевых элементов
  await expect(heading.or(emailInput)).toBeVisible({ timeout: 30_000 })
})
