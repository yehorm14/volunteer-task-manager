import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { HttpResponse, db, http, seed, server } from './server'
import { renderApp } from './renderApp'

describe('register', () => {
  it('creates the account, signs in and opens the dashboard', async () => {
    let registered: unknown = null
    server.use(
      http.post('/api/auth/register', async ({ request }) => {
        registered = await request.json()
        return HttpResponse.json({ id: 7, email: 'new@example.com', is_active: true }, { status: 201 })
      })
    )
    const user = userEvent.setup()
    renderApp('/register', { signedIn: false })
    await user.type(screen.getByLabelText('Email'), 'new@example.com')
    await user.type(screen.getByLabelText('Password'), 'correct-password')
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'All tasks' })).toBeInTheDocument()
    expect(registered).toEqual({ email: 'new@example.com', password: 'correct-password' })
    expect(localStorage.getItem('access_token')).not.toBeNull()
  })

  it('shows the API reason when the email is taken and stays on the form', async () => {
    server.use(
      http.post('/api/auth/register', () => HttpResponse.json({ detail: 'Email already registered' }, { status: 400 }))
    )
    const user = userEvent.setup()
    renderApp('/register', { signedIn: false })
    await user.type(screen.getByLabelText('Email'), 'taken@example.com')
    await user.type(screen.getByLabelText('Password'), 'correct-password')
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('Email already registered')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveValue('taken@example.com')
    expect(localStorage.getItem('access_token')).toBeNull()
  })

  it('shows a readable message for a validation error instead of the raw list', async () => {
    server.use(
      http.post('/api/auth/register', () =>
        HttpResponse.json({ detail: [{ loc: ['body', 'password'], msg: 'too long' }] }, { status: 422 })
      )
    )
    const user = userEvent.setup()
    renderApp('/register', { signedIn: false })
    await user.type(screen.getByLabelText('Email'), 'new@example.com')
    await user.type(screen.getByLabelText('Password'), 'correct-password')
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText(/Check your details\. Passwords need at least 8 characters/)).toBeInTheDocument()
    expect(screen.queryByText('too long')).not.toBeInTheDocument()
  })
})

describe('landing', () => {
  it('links to sign in and register, without the demo button by default', async () => {
    renderApp('/', { signedIn: false })
    expect(await screen.findByRole('heading', { level: 1, name: /to-do list/ })).toBeInTheDocument()

    const nav = screen.getByRole('navigation')
    expect(within(nav).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login')
    expect(within(nav).getByRole('link', { name: 'Create account' })).toHaveAttribute('href', '/register')
    expect(screen.queryByRole('button', { name: 'Try the sample workspace' })).not.toBeInTheDocument()
  })

  it('lets a visitor try the list without an account', async () => {
    const user = userEvent.setup()
    renderApp('/', { signedIn: false })
    await user.type(await screen.findByRole('textbox', { name: 'Add a task' }), 'Wash the van{Enter}')
    await user.click(await screen.findByRole('checkbox', { name: 'Done: Wash the van' }))
    expect(screen.getByRole('button', { name: 'Done 2' })).toBeInTheDocument()
    expect(db.tasks).toHaveLength(0)
  })

  it('sends a signed-in visitor straight to the dashboard', async () => {
    renderApp('/')
    expect(await screen.findByRole('heading', { level: 1, name: 'All tasks' })).toBeInTheDocument()
  })
})

describe('an open task', () => {
  it('opens over its list, saves an edit and goes back to that list', async () => {
    seed([{ title: 'Call the shelter', description: 'Ask about blankets' }])
    const user = userEvent.setup()
    renderApp('/dashboard?show=pending')
    await user.click(await screen.findByRole('link', { name: 'Call the shelter' }))
    expect(window.location.pathname).toBe('/tasks/1')

    const dialog = screen.getByRole('dialog', { name: 'Edit task' })
    const title = within(dialog).getByLabelText('Title')
    await user.clear(title)
    await user.type(title, 'Call the animal shelter')
    const save = within(dialog).getByRole('button', { name: 'Save' })
    await waitFor(() => expect(save).toBeEnabled())
    await user.click(save)

    expect(await screen.findByRole('link', { name: 'Call the animal shelter' })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(window.location.pathname + window.location.search).toBe('/dashboard?show=pending')
    expect(db.tasks[0]).toMatchObject({ title: 'Call the animal shelter', description: 'Ask about blankets' })
  })

  it('asks before dropping unsaved changes', async () => {
    seed([{ title: 'Call the shelter' }])
    const user = userEvent.setup()
    renderApp('/tasks/1')
    await user.type(await screen.findByLabelText('Title'), ' today')
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await user.click(screen.getByRole('button', { name: 'Keep editing' }))
    expect(screen.getByLabelText('Title')).toHaveValue('Call the shelter today')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await user.click(screen.getByRole('button', { name: 'Discard' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(db.tasks[0].title).toBe('Call the shelter')
  })

  it('keeps the edit open with its text when saving fails', async () => {
    seed([{ title: 'Call the shelter' }])
    server.use(http.patch('/api/tasks/:id', () => HttpResponse.json({ detail: 'Database is busy' }, { status: 500 })))
    const user = userEvent.setup()
    renderApp('/tasks/1')
    await user.type(await screen.findByLabelText('Title'), ' today')
    const save = screen.getByRole('button', { name: 'Save' })
    await waitFor(() => expect(save).toBeEnabled())
    await user.click(save)
    expect(await screen.findByRole('alert')).toHaveTextContent('Your changes were not saved. Database is busy')
    expect(screen.getByLabelText('Title')).toHaveValue('Call the shelter today')
  })
})

describe('sign in from a protected page', () => {
  it('returns the user to the page they asked for', async () => {
    const [task] = seed([{ title: 'Sort donations', description: 'Back room' }])
    const user = userEvent.setup()
    renderApp(`/tasks/${task.id}`, { signedIn: false })

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    await user.type(screen.getByLabelText('Email'), 'vol@example.com')
    await user.type(screen.getByLabelText('Password'), 'correct-password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByLabelText('Description')).toHaveValue('Back room')
    expect(window.location.pathname).toBe(`/tasks/${task.id}`)
  })
})
