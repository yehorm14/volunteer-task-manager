import { screen, within } from '@testing-library/react'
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

    expect(await screen.findByRole('heading', { name: 'My Tasks' })).toBeInTheDocument()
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
  it('renders and links to sign in and register, without the demo button by default', async () => {
    renderApp('/', { signedIn: false })
    expect(await screen.findByRole('heading', { level: 1, name: /Organize your volunteer work/ })).toBeInTheDocument()

    const nav = screen.getByRole('navigation')
    expect(within(nav).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login')
    expect(within(nav).getByRole('link', { name: 'Get started' })).toHaveAttribute('href', '/register')
    expect(screen.getByRole('link', { name: 'Get started free' })).toHaveAttribute('href', '/register')
    expect(screen.queryByRole('button', { name: 'Try the sample workspace' })).not.toBeInTheDocument()
  })

  it('sends a signed-in visitor straight to the dashboard', async () => {
    renderApp('/')
    expect(await screen.findByRole('heading', { name: 'My Tasks' })).toBeInTheDocument()
  })
})

describe('task detail', () => {
  it('loads the task and saves an edit', async () => {
    const [task] = seed([{ title: 'Call the shelter', description: 'Ask about blankets' }])
    server.use(
      http.get('/api/tasks/:id', ({ params }) => {
        const found = db.tasks.find((t) => t.id === Number(params.id))
        return found ? HttpResponse.json(found) : HttpResponse.json({ detail: 'Task not found' }, { status: 404 })
      })
    )
    const user = userEvent.setup()
    renderApp(`/tasks/${task.id}`)

    expect(await screen.findByText('Ask about blankets')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    const title = screen.getByLabelText('Title')
    await user.clear(title)
    await user.type(title, 'Call the animal shelter')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByRole('button', { name: 'Edit' })).toBeInTheDocument()
    expect(screen.getAllByText('Call the animal shelter').length).toBeGreaterThan(0)
    expect(db.tasks[0].title).toBe('Call the animal shelter')
  })
})

describe('sign in from a protected page', () => {
  it('returns the user to the page they asked for', async () => {
    const [task] = seed([{ title: 'Sort donations', description: 'Back room' }])
    server.use(http.get('/api/tasks/:id', () => HttpResponse.json(task)))
    const user = userEvent.setup()
    renderApp(`/tasks/${task.id}`, { signedIn: false })

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
    await user.type(screen.getByLabelText('Email'), 'vol@example.com')
    await user.type(screen.getByLabelText('Password'), 'correct-password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('Back room')).toBeInTheDocument()
    expect(window.location.pathname).toBe(`/tasks/${task.id}`)
  })
})
