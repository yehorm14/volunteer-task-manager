import '../preview/storage'
import '../preview/mockApi'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../../context/AuthContext'
import * as api from '../../services/api'
import Design from './Design'

vi.mock('../../services/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../services/api')>()),
  DEMO_ENABLED: true,
}))

function open(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Design />
      </AuthProvider>
    </MemoryRouter>
  )
  return userEvent.setup()
}

async function signIn(path: string) {
  const user = open(path)
  await user.type(await screen.findByLabelText('Email'), 'you@example.com')
  await user.type(screen.getByLabelText('Password'), 'password')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  return user
}

const field = (name: string) => screen.getByRole('region', { name: new RegExp(name) })
const countOf = (name: string) => Number.parseInt(within(field(name)).getByRole('heading', { level: 2 }).textContent ?? '')

afterEach(() => localStorage.clear())

describe('board design', () => {
  it('shows the wall working on the front page before any sign-in', async () => {
    const user = open('/')
    expect(screen.getByRole('heading', { level: 1, name: 'Move it to done.' })).toBeInTheDocument()
    expect(countOf('Completed')).toBe(1)

    await user.click(screen.getByRole('button', { name: /^Move Book the church hall/ }))
    await user.click(within(screen.getByRole('group', { name: /^Move Book/ })).getByRole('button', { name: 'Completed' }))
    expect(countOf('Completed')).toBe(2)
    expect(within(field('Completed')).getByText(/Book the church hall/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Make a task' }))
    expect(within(field('Pending')).getByText(/Call the food bank/)).toBeInTheDocument()
  })

  it('creates, moves and deletes a task after asking', async () => {
    const user = await signIn('/dashboard')
    await user.click(await screen.findByRole('button', { name: 'New task' }))
    await user.click(screen.getByRole('button', { name: 'Add task' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Write a title first.')
    await user.type(screen.getByLabelText('Title'), 'Wash the van')
    await user.click(screen.getByRole('button', { name: 'Add task' }))
    expect(await within(field('Pending')).findByText('Wash the van')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Move Wash the van' }))
    await user.click(within(screen.getByRole('group', { name: 'Move Wash the van to' })).getByRole('button', { name: 'In progress' }))
    expect(within(field('In progress')).getByText('Wash the van')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Delete Wash the van' }))
    expect(screen.getByRole('link', { name: 'Wash the van' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Delete for good' }))
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Wash the van' })).not.toBeInTheDocument())
  })

  it('ticks a task off and back, and adds one straight into a column', async () => {
    const user = await signIn('/dashboard')
    await user.click(await screen.findByRole('button', { name: /^Finish Order hi-vis vests/ }))
    expect(within(field('Completed')).getByRole('link', { name: /Order hi-vis vests/ })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Put Order hi-vis vests/ }))
    expect(within(field('Pending')).getByRole('link', { name: /Order hi-vis vests/ })).toBeInTheDocument()

    await user.click(within(field('In progress')).getByRole('button', { name: 'Add a task' }))
    await user.type(screen.getByLabelText('Title'), 'Sort the badges')
    await user.click(screen.getByRole('button', { name: 'Add task' }))
    expect(await within(field('In progress')).findByText('Sort the badges')).toBeInTheDocument()
  })

  it('opens a task from its address, saves an edit and guards unsaved text', async () => {
    const user = await signIn('/tasks/5')
    const dialog = await screen.findByRole('dialog', { name: /Find two drivers/ })
    const title = within(dialog).getByLabelText('Title')
    await waitFor(() => expect(title).toHaveValue('Find two drivers for the Tuesday meals-on-wheels round'))
    await user.clear(title)
    await user.type(title, 'Find three drivers')
    await user.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Close without saving')
    await user.click(within(dialog).getByRole('button', { name: 'Keep writing' }))
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))
    expect(await within(dialog).findByText('Saved')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(await screen.findByRole('link', { name: 'Find three drivers' })).toBeInTheDocument()
  })

  it('turns notes into one saved task and opens it', async () => {
    const user = await signIn('/dashboard')
    await user.click(await screen.findByRole('button', { name: 'Paste notes' }))
    await user.type(screen.getByRole('textbox'), 'need to sweep the hall, bring brooms')
    await user.click(screen.getByRole('button', { name: 'Make a task' }))
    expect(await screen.findByText(/Saved from your notes/, {}, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Task: Sweep the hall' })).toBeInTheDocument()
  })

  it('keeps the sample workspace read-only', async () => {
    const user = open('/')
    await user.click(screen.getAllByRole('button', { name: 'Open the sample' })[0])
    expect(await screen.findByText(/You can look, but not change anything/)).toBeInTheDocument()
    await user.click(await screen.findByRole('link', { name: /Collect DBS/ }))
    expect(await screen.findByRole('dialog')).toHaveTextContent('Status: Completed')
    expect(screen.queryByRole('button', { name: /New task|Paste notes|Move|Delete|category|Save/ })).not.toBeInTheDocument()
  })

  it('offers a retry when loading fails, and undoes a move that was not saved', async () => {
    vi.spyOn(api, 'getTaskPage').mockRejectedValueOnce(new Error('offline'))
    const user = await signIn('/dashboard')
    await user.click(await screen.findByRole('button', { name: 'Try again' }))
    await screen.findByRole('link', { name: /Print sign-in sheets/ })

    vi.spyOn(api, 'updateTask').mockRejectedValueOnce(new Error('offline'))
    await user.click(screen.getByRole('button', { name: /^Move Print/ }))
    await user.click(within(screen.getByRole('group', { name: /^Move Print/ })).getByRole('button', { name: 'Completed' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not update')
    expect(within(field('In progress')).getByText(/Print sign-in sheets/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
