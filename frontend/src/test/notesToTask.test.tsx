import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { countOf, renderApp } from './renderApp'
import { HttpResponse, db, http, seed, server } from './server'

async function openNotes() {
  seed([{ title: 'Existing task' }])
  const user = userEvent.setup()
  renderApp('/dashboard')
  await screen.findByRole('link', { name: 'Existing task' })
  await user.click(screen.getByRole('button', { name: 'Add from notes' }))
  const dialog = screen.getByRole('dialog', { name: 'Add a task from notes' })
  return { user, dialog, box: within(dialog).getByRole('textbox'), add: within(dialog).getByRole('button', { name: 'Add task' }) }
}

function saveExtracted() {
  const task = { id: db.nextId++, title: 'Call the shelter', description: 'About food', status: 'pending', owner_id: 1 }
  db.tasks.push(task)
  return HttpResponse.json(task, { status: 201 })
}

describe('a task from notes', () => {
  it('opens the new task to check, and lists it without a reload', async () => {
    server.use(http.post('/api/tasks/extract', saveExtracted))
    const { user, box, add } = await openNotes()
    await user.type(box, 'call shelter about food')
    await user.click(add)

    const task = await screen.findByRole('dialog', { name: 'Edit task' })
    expect(task).toHaveTextContent('Added from your notes')
    expect(within(task).getByLabelText('Title')).toHaveValue('Call the shelter')
    await user.click(within(task).getByRole('button', { name: 'Cancel' }))
    expect(await screen.findAllByRole('link', { name: 'Call the shelter' })).toHaveLength(1)
    expect(screen.getAllByRole('link', { name: 'Existing task' })).toHaveLength(1)
    expect(countOf('To do')).toBe(2)
  })

  it('blocks notes that are too long without calling the API', async () => {
    let calls = 0
    server.use(http.post('/api/tasks/extract', () => { calls++; return HttpResponse.json({}, { status: 500 }) }))
    const { user, box, add } = await openNotes()
    fireEvent.change(box, { target: { value: 'a'.repeat(10_001) } })
    expect(screen.getByRole('alert')).toHaveTextContent('Shorten them to 10,000 characters')
    expect(add).toBeDisabled()
    await user.click(add)
    expect(calls).toBe(0)
    fireEvent.change(box, { target: { value: 'a'.repeat(10_000) } })
    expect(add).toBeEnabled()
  })

  it.each([
    ['a validation list', 422, [{ msg: 'String should have at most 10000 characters' }], 'String should have at most 10000 characters'],
    ['a provider error', 502, 'AI provider error. Try again.', 'AI provider error. Try again.'],
    ['AI being switched off', 503, 'AI is not configured', 'AI is not configured'],
  ])('shows %s as text, keeps the notes and allows a retry', async (_, status, detail, message) => {
    server.use(
      http.post('/api/tasks/extract', () => HttpResponse.json({ detail }, { status }), { once: true }),
      http.post('/api/tasks/extract', saveExtracted)
    )
    const { user, box, add } = await openNotes()
    await user.type(box, 'some notes')
    await user.click(add)
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(box).toHaveValue('some notes')
    expect(countOf('To do')).toBe(1)

    await waitFor(() => expect(add).toBeEnabled())
    await user.click(add)
    expect(await screen.findByRole('dialog', { name: 'Edit task' })).toBeInTheDocument()
  })
})

describe('category suggestion', () => {
  it('shows the suggestion, or why there is none', async () => {
    const [task] = seed([{ title: 'Call the shelter' }])
    server.use(
      http.post('/api/tasks/:id/ai-categorize', () => HttpResponse.json({}, { status: 500 }), { once: true }),
      http.post('/api/tasks/:id/ai-categorize', () => HttpResponse.json({ task_id: task.id, ai_suggestion: 'Outreach: a call.' }))
    )
    const user = userEvent.setup()
    renderApp(`/tasks/${task.id}`)
    await user.click(await screen.findByRole('button', { name: 'Suggest a category with AI' }))
    expect(await screen.findByText('The server returned an error (500).')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Suggest a category with AI' }))
    expect(await screen.findByText('Outreach: a call.')).toBeInTheDocument()
  })
})
