import '../preview/storage'
import '../preview/mockApi'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../../context/AuthContext'
import * as api from '../../services/api'
import Design from './Design'

// The preview API keeps its tasks for the whole file, so each test uses a task of its own.
const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Design />
      </AuthProvider>
    </MemoryRouter>
  )

const list = () => screen.findByRole('navigation', { name: 'Tasks' })
const taskPane = () => screen.getByRole('region', { name: /^(Open|New) task$/ })
const title = () => within(taskPane()).getByRole('textbox', { name: 'Title' })

async function signInAt(path = '/dashboard') {
  const user = userEvent.setup()
  renderAt(path)
  await user.type(await screen.findByLabelText('Email'), 'coordinator@example.com')
  await user.type(screen.getByLabelText('Password'), 'long-enough')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  await list()
  return user
}

describe('desk design', () => {
  it('turns the prepared note on the front page into a task without signing in', async () => {
    const user = userEvent.setup()
    renderAt('/')
    expect(await screen.findByRole('heading', { level: 1, name: 'Messy notes become clear tasks.' })).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Try another note' }))
    expect(screen.getByText('The task will appear here')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Make a task' }))
    expect(screen.getByRole('heading', { name: 'Book the church hall for the winter coat drive' })).toBeVisible()
    // The same task has joined the example list.
    expect(within(await list()).getByText('Book the church hall for the winter coat drive')).toBeVisible()
  })

  it('makes a task from notes and opens it beside the list', async () => {
    const user = await signInAt()
    await user.type(screen.getByLabelText('Write or paste notes'), 'need to ring the school, ask about the hall')
    await user.click(screen.getByRole('button', { name: 'Make a task' }))

    expect(await screen.findByText(/Made from your notes and saved/, {}, { timeout: 3000 })).toBeVisible()
    expect(title()).toHaveValue('Ring the school')
    expect(within(await list()).getByRole('link', { name: 'Ring the school' })).toHaveAttribute('aria-current', 'true')
    expect(screen.getByLabelText('Write or paste notes')).toHaveValue('')
  })

  it('saves a typed task and opens it', async () => {
    const user = await signInAt()
    await user.click(screen.getByRole('button', { name: 'Type it yourself' }))
    expect(screen.getByRole('button', { name: 'Save task' })).toBeDisabled()
    await user.type(title(), 'Buy tea and biscuits')
    await user.click(screen.getByRole('button', { name: 'Save task' }))

    // The row arrives as soon as the task is saved; opening it follows a moment later.
    const row = await within(await list()).findByRole('link', { name: 'Buy tea and biscuits' })
    await waitFor(() => expect(row).toHaveAttribute('aria-current', 'true'))
    expect(title()).toHaveValue('Buy tea and biscuits')
  })

  it('moves through the list with arrow keys and keeps unsaved words', async () => {
    const user = await signInAt('/tasks/2')
    await waitFor(() => expect(title()).toHaveValue('Print sign-in sheets for the community garden'))
    await user.type(title(), ' today')
    within(await list()).getByRole('link', { current: true }).focus()

    await user.keyboard('{ArrowDown}')
    expect(title()).toHaveValue('Update the volunteer rota for the December shifts')
    await user.keyboard('{ArrowUp}')
    expect(title()).toHaveValue('Print sign-in sheets for the community garden today')

    await waitFor(() => expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled())
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('Saved.')).toBeVisible()
    await user.click(screen.getByRole('radio', { name: 'Completed' }))
    await waitFor(() => expect(within(taskPane()).getByRole('radio', { name: 'Completed' })).toBeChecked())
  })

  it('asks before deleting, and says so when the delete fails', async () => {
    const user = await signInAt('/tasks/1')
    vi.spyOn(api, 'deleteTask').mockRejectedValueOnce(new Error('offline'))
    const name = "Call the food bank about Saturday's collection"

    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    await user.click(screen.getByRole('button', { name: 'Delete task' }))
    expect(await screen.findByText(/Could not delete/)).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(screen.queryByText(/Could not delete/)).not.toBeInTheDocument()

    await user.click(within(await list()).getByRole('link', { name }))
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    await user.click(screen.getByRole('button', { name: 'Delete task' }))
    await waitFor(() => expect(screen.queryByRole('link', { name })).not.toBeInTheDocument())
  })

  it('shows the sample workspace without anything that writes', async () => {
    const user = userEvent.setup()
    vi.spyOn(api, 'getTaskPage').mockRejectedValueOnce(new Error('offline'))
    localStorage.setItem('access_token', 'x.e30.x')
    localStorage.setItem(api.DEMO_SESSION_KEY, '1')
    renderAt('/dashboard')

    await user.click(await screen.findByRole('button', { name: 'Try again' }))
    await list()
    expect(screen.getByText(/read-only/)).toBeVisible()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
    for (const name of [/make a task/i, /delete/i, /category/i, /type it/i]) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    }
  })
})
