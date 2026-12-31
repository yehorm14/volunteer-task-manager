import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const TASKS = [
  { id: 1, title: 'Call the food bank', description: 'Ask about Saturday', status: 'pending', owner_id: 1 },
  { id: 2, title: 'Print sign-in sheets', description: null, status: 'in_progress', owner_id: 1 },
  { id: 3, title: 'Send thank-you emails', description: null, status: 'completed', owner_id: 1 },
]

test.beforeEach(async ({ page }) => {
  let tasks = TASKS.map((task) => ({ ...task }))
  await page.route('**/api/tasks**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const id = Number(url.pathname.split('/').pop())
    if (url.pathname.endsWith('/totals')) {
      const count = (status: string) => tasks.filter((task) => task.status === status).length
      const by_status = { pending: count('pending'), in_progress: count('in_progress'), completed: count('completed') }
      return route.fulfill({ json: { total: tasks.length, by_status } })
    }
    if (request.method() === 'POST') {
      const task = { id: 9, owner_id: 1, description: null, ...request.postDataJSON() }
      tasks.push(task)
      return route.fulfill({ status: 201, json: task })
    }
    if (request.method() === 'DELETE') {
      tasks = tasks.filter((task) => task.id !== id)
      return route.fulfill({ status: 204 })
    }
    if (!id) {
      const status = url.searchParams.get('status')
      return route.fulfill({ json: tasks.filter((task) => !status || task.status === status) })
    }
    const task = tasks.find((candidate) => candidate.id === id)
    if (request.method() === 'PATCH') Object.assign(task!, request.postDataJSON())
    return route.fulfill({ json: task })
  })
  await page.addInitScript(() => {
    const payload = btoa(JSON.stringify({ sub: 'vol@example.com' }))
    localStorage.setItem('access_token', 'x.' + payload + '.x')
  })
  await page.goto('/dashboard')
  await expect(page.getByRole('link', { name: 'Call the food bank' })).toBeVisible()
})

async function expectNoAxeViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations).toEqual([])
}

test('the list, an open task and the board pass axe', async ({ page }) => {
  await expectNoAxeViolations(page)
  await page.getByRole('button', { name: 'More for Call the food bank' }).click()
  await expectNoAxeViolations(page)
  await page.getByRole('menuitem', { name: 'Edit' }).click()
  await expect(page.getByRole('dialog', { name: 'Edit task' })).toBeVisible()
  await expectNoAxeViolations(page)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Board' }).click()
  await expectNoAxeViolations(page)
})

test('a task can be ticked straight after adding one', async ({ page }) => {
  const field = page.getByRole('textbox', { name: 'Add a task' })
  await field.fill('Pack food boxes')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('link', { name: 'Pack food boxes' })).toBeVisible()
  await expect(field).toBeFocused()
  // The open form above folds away on this click, which must still land on the tick.
  await page.getByRole('checkbox', { name: 'Done: Pack food boxes' }).click()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add task' })).toHaveCount(0)
})

test('fits a 320px screen without sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await page.getByRole('textbox', { name: 'Add a task' }).focus()
  await expect(page.getByRole('button', { name: 'Add task' })).toBeVisible()
  // The page draws one wide frame after the resize, before React switches to the phone layout.
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('a task opens with the keyboard, keeps the focus inside and gives it back', async ({ page }) => {
  const link = page.getByRole('link', { name: 'Call the food bank' })
  await link.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/tasks\/1$/)
  const dialog = page.getByRole('dialog', { name: 'Edit task' })
  const close = dialog.getByRole('button', { name: 'Close' })
  await expect(close).toBeFocused()

  // The page behind stays in the document, but the native dialog blocks its focus.
  await page.getByRole('searchbox', { includeHidden: true }).evaluate((field) => (field as HTMLElement).focus())
  await expect(close).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(dialog.getByRole('button', { name: 'Save' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(close).toBeFocused()

  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(link).toBeFocused()
  await expect(page).toHaveURL(/\/dashboard$/)
})

test('a click outside closes an open task, unless something is unsaved', async ({ page }) => {
  await page.getByRole('link', { name: 'Call the food bank' }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit task' })
  await dialog.getByLabel('Title').fill('Call the food bank today')
  await page.mouse.click(5, 5)
  await dialog.getByRole('button', { name: 'Keep editing' }).click()
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toHaveCount(0)
  await page.getByRole('link', { name: 'Call the food bank today' }).click()
  await expect(dialog).toBeVisible()
  await page.mouse.click(5, 5)
  await expect(dialog).toHaveCount(0)
})

test('a card dragged to Done is finished, and does not open', async ({ page }) => {
  await page.getByRole('button', { name: 'Board' }).click()
  const card = (await page.getByRole('link', { name: 'Call the food bank' }).boundingBox())!
  const done = page.getByRole('region', { name: /^Done/ })
  const target = (await done.boundingBox())!
  await page.mouse.move(card.x + 10, card.y + 5)
  await page.mouse.down()
  await page.mouse.move(target.x + 60, target.y + 120, { steps: 8 })
  await page.mouse.up()
  await expect(done.getByRole('link', { name: 'Call the food bank' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
