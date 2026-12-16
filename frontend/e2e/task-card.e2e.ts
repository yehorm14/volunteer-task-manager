import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const TASK = { id: 1, title: 'Call the food bank', description: 'Ask about Saturday', status: 'pending', owner_id: 1 }

test.beforeEach(async ({ page }) => {
  await page.route('**/api/tasks**', async (route) => {
    const url = new URL(route.request().url())
    await route.fulfill({ json: url.pathname.endsWith('/tasks/1') ? TASK : [TASK] })
  })
  await page.addInitScript(() => {
    const payload = btoa(JSON.stringify({ sub: 'vol@example.com' }))
    localStorage.setItem('access_token', 'x.' + payload + '.x')
  })
  await page.goto('/dashboard')
})

test('a task card opens with the keyboard and passes axe (issue #72)', async ({ page }) => {
  const link = page.getByRole('link', { name: 'Call the food bank' })
  await expect(link).toBeVisible()
  const accessibility = await new AxeBuilder({ page }).include('main').analyze()
  expect(accessibility.violations).toEqual([])

  await link.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/tasks\/1$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Call the food bank' })).toBeVisible()
})
