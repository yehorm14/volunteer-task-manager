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

async function signIn(path = '/dashboard') {
  const user = open(path)
  await user.type(await screen.findByLabelText('Email'), 'you@example.com')
  await user.type(screen.getByLabelText('Password'), 'password')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  await screen.findByRole('link', { name: /^All tasks \d/ })
  return user
}

const countOf = (list: string) =>
  Number(screen.getByRole('link', { name: new RegExp(`^${list} \\d`) }).textContent?.match(/\d+$/)?.[0])

afterEach(() => localStorage.clear())

describe('to-do design', () => {
  it('works on the front page before any sign-in', async () => {
    const user = open('/')
    await user.type(screen.getByRole('textbox', { name: 'Add a task' }), 'Wash the van{Enter}')
    await user.click(await screen.findByRole('checkbox', { name: 'Done: Wash the van' }))
    expect(screen.getByRole('button', { name: /^Done 2/ })).toBeInTheDocument()
  })

  it('adds one task after another with Enter, into the status that is picked', async () => {
    const user = await signIn()
    const todo = countOf('To do')
    const field = screen.getByRole('textbox', { name: 'Add a task' })
    await user.type(field, 'Wash the van{Enter}')
    expect(await screen.findByRole('link', { name: 'Wash the van' })).toBeInTheDocument()
    await waitFor(() => expect(field).toHaveValue(''))
    expect(field).toHaveFocus()
    await user.type(field, 'Sort the badges')
    await user.selectOptions(screen.getByLabelText('Status'), 'In progress')
    await user.click(screen.getByRole('button', { name: 'Add task' }))
    await screen.findByRole('link', { name: 'Sort the badges' })
    expect(countOf('To do')).toBe(todo + 1)
  })

  it('keeps what was typed when adding fails', async () => {
    const user = await signIn()
    vi.spyOn(api, 'createTask').mockRejectedValueOnce(new Error('offline'))
    const field = screen.getByRole('textbox', { name: 'Add a task' })
    await user.type(field, 'Buy tea{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent('The task was not added.')
    expect(field).toHaveValue('Buy tea')
  })

  it('ticks a task off, and Undo puts it back where it was', async () => {
    const user = await signIn()
    const [doing, done] = [countOf('In progress'), countOf('Done')]
    await user.click(screen.getByRole('checkbox', { name: /Order hi-vis vests/ }))
    expect([countOf('In progress'), countOf('Done')]).toEqual([doing - 1, done + 1])
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect([countOf('In progress'), countOf('Done')]).toEqual([doing, done])
  })

  it('moves and deletes from the menu, asking before a delete', async () => {
    const user = await signIn()
    const doing = countOf('In progress')
    await user.click(screen.getByRole('button', { name: /^More for Book the church hall/ }))
    await user.keyboard('{ArrowDown}{Enter}')
    expect(countOf('In progress')).toBe(doing + 1)

    await user.click(screen.getByRole('button', { name: /^More for Book the church hall/ }))
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }))
    const dialog = screen.getByRole('dialog', { name: 'Delete this task?' })
    expect(screen.getByRole('link', { name: /Book the church hall/, hidden: true })).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.queryByRole('link', { name: /Book the church hall/ })).not.toBeInTheDocument())
  })

  it('narrows the list by status and by search', async () => {
    const user = await signIn()
    await user.click(screen.getByRole('link', { name: /^Done \d/ }))
    expect(screen.getByRole('heading', { level: 1, name: 'Done' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Collect DBS/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /food bank/ })).not.toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: /^All tasks/ }))
    expect(screen.queryByRole('link', { name: /Collect DBS/ })).not.toBeInTheDocument()
    // Done is folded, but a search still finds what is in it, by description too.
    await user.type(screen.getByRole('searchbox'), 'forms filed')
    expect(screen.getByRole('link', { name: /Collect DBS/ })).toBeInTheDocument()
    await user.type(screen.getByRole('searchbox'), 'zzz')
    expect(screen.getByText(/No tasks match/)).toBeInTheDocument()
  })

  it('edits a task, and asks before dropping unsaved changes', async () => {
    const user = await signIn()
    await user.click(screen.getByRole('link', { name: /Find two drivers/ }))
    const dialog = screen.getByRole('dialog', { name: 'Edit task' })
    const title = within(dialog).getByLabelText('Title')
    await user.clear(title)
    await user.type(title, 'Find three drivers')
    await user.selectOptions(within(dialog).getByLabelText('Status'), 'In progress')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await user.click(within(dialog).getByRole('button', { name: 'Keep editing' }))
    const save = within(dialog).getByRole('button', { name: 'Save' })
    await waitFor(() => expect(save).toBeEnabled())
    await user.click(save)
    expect(await screen.findByText('Changes saved')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByRole('link', { name: 'Find three drivers' })).toBeInTheDocument()
  })

  it('switches to the board and remembers it', async () => {
    const user = await signIn()
    await user.click(screen.getByRole('button', { name: 'Board' }))
    const column = screen.getByRole('region', { name: /^In progress/ })
    await user.type(within(column).getByRole('textbox', { name: 'Add a task to In progress' }), 'Fix the gate{Enter}')
    expect(await within(column).findByRole('link', { name: 'Fix the gate' })).toBeInTheDocument()
    expect(localStorage.getItem('task-view')).toBe('board')
  })

  it('turns notes into one task and opens it to check', async () => {
    const user = await signIn()
    await user.click(screen.getByRole('button', { name: 'Add from notes' }))
    const dialog = screen.getByRole('dialog', { name: 'Add a task from notes' })
    await user.type(within(dialog).getByRole('textbox'), 'need to sweep the hall, bring brooms')
    await user.click(within(dialog).getByRole('button', { name: 'Add task' }))
    expect(await screen.findByText(/Added from your notes/, {}, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.getByLabelText('Title')).toHaveValue('Sweep the hall')
  })

  it('keeps the sample workspace read-only', async () => {
    const user = open('/')
    await user.click(screen.getByRole('button', { name: 'Open the sample' }))
    await user.click(await screen.findByRole('link', { name: /Print sign-in sheets/ }))
    expect(screen.getByRole('dialog')).toHaveTextContent('Status: In progress')
    expect(screen.queryByRole('checkbox', { hidden: true })).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Add|More for|Save|Delete|category/, hidden: true })
    ).not.toBeInTheDocument()
  })

  it('offers a retry when loading fails, and puts back a move that was not saved', async () => {
    vi.spyOn(api, 'getTaskPage').mockRejectedValueOnce(new Error('offline'))
    const user = open('/login')
    await user.type(await screen.findByLabelText('Email'), 'you@example.com')
    await user.type(screen.getByLabelText('Password'), 'password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await user.click(await screen.findByRole('button', { name: 'Try again' }))
    const box = await screen.findByRole('checkbox', { name: /Print sign-in sheets/ })
    const doing = countOf('In progress')
    vi.spyOn(api, 'updateTask').mockRejectedValueOnce(new Error('offline'))
    await user.click(box)
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not update')
    expect(screen.queryByText('Task done')).not.toBeInTheDocument()
    expect(countOf('In progress')).toBe(doing)
  })
})
