import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { TASK_PAGE_SIZE, getTaskPage } from '../services/api'
import { HttpResponse, db, delay, http, seed, server } from './server'
import { countOf, deleteTask, pickFromMenu, renderApp } from './renderApp'

/** Count GET /tasks list requests (not /tasks/:id or /tasks/totals) made by the app. */
let listRequests: URL[] = []
beforeEach(() => {
  listRequests = []
  server.events.on('request:start', ({ request }) => {
    const url = new URL(request.url)
    if (request.method === 'GET' && url.pathname === '/api/tasks') listRequests.push(url)
  })
  return () => server.events.removeAllListeners()
})

function seedMany(n: number, status = (i: number) => (i % 4 === 0 ? 'completed' : 'pending')) {
  return seed(Array.from({ length: n }, (_, i) => ({ title: `Task ${i + 1}`, status: status(i + 1) })))
}

describe('getTaskPage', () => {
  it('returns one page and says whether more exist', async () => {
    seedMany(TASK_PAGE_SIZE + 5)
    const first = await getTaskPage()
    expect(first.tasks).toHaveLength(TASK_PAGE_SIZE)
    expect(first.hasMore).toBe(true)
    const second = await getTaskPage({ offset: TASK_PAGE_SIZE })
    expect(second.tasks).toHaveLength(5)
    expect(second.hasMore).toBe(false)
  })
})

describe('dashboard paging', () => {
  it('renders the first 100 of 1,000 tasks after one list request, with totals for all of them', async () => {
    // Before this change the dashboard made 11 list requests (10 full pages and an empty one) first.
    seedMany(1000)
    renderApp('/dashboard')

    expect(await screen.findByText('Task 100')).toBeInTheDocument()
    expect(screen.queryByText('Task 101')).not.toBeInTheDocument()
    expect(listRequests).toHaveLength(1)
    await waitFor(() => expect(countOf('All tasks')).toBe(1000))
    expect(countOf('Done')).toBe(250)
    expect(countOf('To do')).toBe(750)
  })

  it('does not wait for later pages: a slow second page cannot block the first render', async () => {
    seedMany(250)
    server.use(
      http.get('/api/tasks', async ({ request }) => {
        const url = new URL(request.url)
        const offset = Number(url.searchParams.get('offset') ?? 0)
        const limit = Number(url.searchParams.get('limit') ?? 100)
        if (offset > 0) await delay('infinite')
        return HttpResponse.json(db.tasks.slice(offset, offset + limit))
      })
    )
    const user = userEvent.setup()
    renderApp('/dashboard')
    expect(await screen.findByText('Task 1')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Load more tasks' }))
    // The first page stays usable while the next one is still loading.
    expect(screen.getByText('Task 100')).toBeInTheDocument()
    expect(screen.queryByText('Task 101')).not.toBeInTheDocument()
  })

  it('loads the next page on request and retries after a failure without losing loaded tasks', async () => {
    seedMany(150)
    let failNext = true
    server.use(
      http.get('/api/tasks', ({ request }) => {
        const url = new URL(request.url)
        const offset = Number(url.searchParams.get('offset') ?? 0)
        const limit = Number(url.searchParams.get('limit') ?? 100)
        if (offset > 0 && failNext) {
          failNext = false
          return HttpResponse.json({ detail: 'Database is busy' }, { status: 500 })
        }
        return HttpResponse.json(db.tasks.slice(offset, offset + limit))
      })
    )
    const user = userEvent.setup()
    renderApp('/dashboard')
    expect(await screen.findByText('Task 100')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Load more tasks' }))
    expect(await screen.findByText(/More tasks could not be loaded\. Your loaded tasks are still here\./)).toBeInTheDocument()
    expect(screen.getByText('Task 100')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Task 150')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Load more tasks|Try again/ })).not.toBeInTheDocument()
    expect(screen.getAllByText(/^Task \d+$/)).toHaveLength(150)
  })

  it('a status filter finds tasks outside the first unfiltered page', async () => {
    // Only tasks 201 and 202 are completed, far beyond the first page.
    seedMany(300, (i) => (i > 200 && i <= 202 ? 'completed' : 'pending'))
    const user = userEvent.setup()
    renderApp('/dashboard')
    expect(await screen.findByText('Task 1')).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: /^Done/ }))
    expect(await screen.findByText('Task 201')).toBeInTheDocument()
    expect(screen.getByText('Task 202')).toBeInTheDocument()
    expect(screen.queryByText('Task 1')).not.toBeInTheDocument()
    expect(listRequests[listRequests.length - 1]?.searchParams.get('status')).toBe('completed')
  })

  it('keeps totals right after a create, a status change and a delete', async () => {
    seedMany(120, () => 'pending')
    const user = userEvent.setup()
    renderApp('/dashboard')
    await waitFor(() => expect(countOf('All tasks')).toBe(120))

    await user.type(screen.getByRole('textbox', { name: 'Add a task' }), 'Pack food boxes{Enter}')
    await waitFor(() => expect(countOf('All tasks')).toBe(121))

    await pickFromMenu(user, 'Task 1', 'Move to In progress')
    await waitFor(() => expect(countOf('In progress')).toBe(1))
    expect(countOf('To do')).toBe(120)

    await deleteTask(user, 'Task 1')
    await waitFor(() => expect(countOf('All tasks')).toBe(120))
    expect(countOf('In progress')).toBe(0)
  })

  it('after deleting a loaded task, Load more asks from the shifted offset and misses nothing', async () => {
    seedMany(150, () => 'pending')
    const user = userEvent.setup()
    renderApp('/dashboard')
    expect(await screen.findByText('Task 100')).toBeInTheDocument()

    await deleteTask(user, 'Task 5')
    await waitFor(() => expect(screen.queryByText('Task 5')).not.toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: 'Load more tasks' }))
    expect(await screen.findByText('Task 150')).toBeInTheDocument()
    expect(listRequests[listRequests.length - 1].searchParams.get('offset')).toBe('99')
    const titles = screen.getAllByText(/^Task \d+$/).map((el) => el.textContent)
    expect(titles).toHaveLength(149)
    expect(new Set(titles).size).toBe(149)
    expect(titles).toContain('Task 101')
  })

  it('in a filtered view, moving a task out of the filter shifts the offset for Load more', async () => {
    seedMany(150, () => 'pending')
    const user = userEvent.setup()
    renderApp('/dashboard')
    expect(await screen.findByText('Task 1')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: /^To do/ }))
    await waitFor(() => expect(listRequests[listRequests.length - 1]?.searchParams.get('status')).toBe('pending'))
    expect(await screen.findByText('Task 100')).toBeInTheDocument()

    await pickFromMenu(user, 'Task 3', 'Move to In progress')
    await waitFor(() => expect(db.tasks[2].status).toBe('in_progress'))

    await user.click(screen.getByRole('button', { name: 'Load more tasks' }))
    expect(await screen.findByText('Task 150')).toBeInTheDocument()
    expect(listRequests[listRequests.length - 1].searchParams.get('offset')).toBe('99')
    expect(screen.getByText('Task 101')).toBeInTheDocument()
  })

  it('asks for the next page again if a delete lands while it is loading', async () => {
    seedMany(150, () => 'pending')
    let releaseFirstPage2: (() => void) | null = null
    let page2Calls = 0
    server.use(
      http.get('/api/tasks', async ({ request }) => {
        const url = new URL(request.url)
        const offset = Number(url.searchParams.get('offset') ?? 0)
        const limit = Number(url.searchParams.get('limit') ?? 100)
        if (offset > 0 && page2Calls++ === 0) {
          // Hold the first next-page request until after the delete, then answer at the old offset.
          await new Promise<void>((resolve) => (releaseFirstPage2 = resolve))
          return HttpResponse.json(db.tasks.slice(offset, offset + limit))
        }
        return HttpResponse.json(db.tasks.slice(offset, offset + limit))
      })
    )
    const user = userEvent.setup()
    renderApp('/dashboard')
    expect(await screen.findByText('Task 100')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Load more tasks' }))
    await waitFor(() => expect(releaseFirstPage2).not.toBeNull())
    await deleteTask(user, 'Task 5')
    await waitFor(() => expect(db.tasks).toHaveLength(149))
    releaseFirstPage2!()

    expect(await screen.findByText('Task 150')).toBeInTheDocument()
    expect(page2Calls).toBe(2)
    expect(screen.getByText('Task 101')).toBeInTheDocument()
    expect(screen.getAllByText(/^Task \d+$/)).toHaveLength(149)
  })

  it('keeps the lists and hides unknown numbers when totals fail and the chosen filter matches nothing', async () => {
    seedMany(3, () => 'pending')
    server.use(http.get('/api/tasks/totals', () => HttpResponse.json({ detail: 'busy' }, { status: 500 })))
    const user = userEvent.setup()
    renderApp('/dashboard')
    expect(await screen.findByText('Task 1')).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: /^Done/ }))
    expect(await screen.findByText('Nothing under Done.')).toBeInTheDocument()
    expect(countOf('To do')).toBeNull()
    await user.click(screen.getByRole('link', { name: /^All tasks/ }))
    expect(await screen.findByText('Task 1')).toBeInTheDocument()
  })
})
