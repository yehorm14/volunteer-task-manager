import '../preview/storage'
import '../preview/mockApi'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { expect, test } from 'vitest'
import { AuthProvider } from '../../context/AuthContext'
import Design from './Design'

// The mock API keeps its tasks for the whole file, so each test works on tasks it names itself.
function open(path: string, { signedIn = false } = {}) {
  if (signedIn) localStorage.setItem('access_token', `x.${btoa(JSON.stringify({ sub: 'vol@example.com' }))}.x`)
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Design />
      </AuthProvider>
    </MemoryRouter>
  )
  return userEvent.setup()
}

const onStage = (name: string) => screen.findByRole('region', { name })
const button = (name: string | RegExp) => screen.getByRole('button', { name })

test('the front page works before any sign-in: finish a task and the next one arrives, then undo', async () => {
  const user = open('/')
  await onStage('Print sign-in sheets for the community garden')

  await user.click(button('Finish task'))
  await onStage('Update the volunteer rota for the December shifts')
  expect(button('3 finished')).toBeInTheDocument()

  await user.click(button('Undo finish'))
  await onStage('Print sign-in sheets for the community garden')
  expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login')
  expect(screen.getAllByRole('link', { name: 'Create account' })[0]).toHaveAttribute('href', '/register')
})

test('signing in leads to the stage; skipping changes the task on it but not its status', async () => {
  const user = open('/login')
  await user.type(await screen.findByLabelText('Email'), 'vol@example.com')
  await user.type(screen.getByLabelText('Password'), 'correct-password')
  await user.click(button('Sign in'))

  await onStage('Print sign-in sheets for the community garden')
  await user.click(button('Skip'))
  await onStage('Update the volunteer rota for the December shifts')
  expect(button('2 finished')).toBeInTheDocument()
})

test('the open queue finds a task by any word, and puts it on the stage to be started', async () => {
  const user = open('/dashboard', { signedIn: true })
  await user.click(await screen.findByRole('button', { name: 'All 8 tasks' }))
  const list = screen.getByRole('dialog', { name: 'All tasks' })
  await user.type(within(list).getByRole('searchbox', { name: 'Find a task' }), 'january hall')
  expect(within(list).getAllByRole('listitem')).toHaveLength(1)
  await user.click(within(list).getByRole('button', { name: 'Book the church hall for the winter coat drive' }))

  await onStage('Book the church hall for the winter coat drive')
  await user.click(button('Start task'))
  expect(await screen.findByRole('button', { name: 'Finish task' })).toBeInTheDocument()
  expect(await onStage('Book the church hall for the winter coat drive')).toBeInTheDocument()
})

test('one field writes a task: first line is the title, the rest the details; delete asks first', async () => {
  const user = open('/dashboard', { signedIn: true })
  await user.click(await screen.findByRole('button', { name: 'New task' }))
  await user.click(button('Add task'))
  expect(screen.getByRole('alert')).toHaveTextContent('Write something first.')
  await user.type(screen.getByRole('textbox', { name: 'What needs doing?' }), 'Wash the minibus{Enter}Keys are in the office')
  await user.click(button('Add task'))

  await user.click(await screen.findByRole('button', { name: 'All 9 tasks' }))
  await user.click(button('Delete Wash the minibus'))
  await user.click(within(screen.getByRole('dialog', { name: 'Delete this task?' })).getByRole('button', { name: 'Delete task' }))
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Wash the minibus' })).not.toBeInTheDocument())
})

test('notes become a saved task on the stage', async () => {
  const user = open('/dashboard', { signedIn: true })
  await user.click(await screen.findByRole('button', { name: 'New task' }))
  await user.type(screen.getByRole('textbox', { name: 'What needs doing?' }), 'we need to ring the school, ask about the hall keys')
  await user.click(button('Turn notes into a task'))
  await screen.findByRole('region', { name: 'Ring the school' }, { timeout: 3000 })
  expect(screen.getByText('Ask about the hall keys')).toBeInTheDocument()
})

test('an opened task can be edited in place', async () => {
  const user = open('/tasks/7', { signedIn: true })
  const title = await screen.findByRole('textbox', { name: 'Title' })
  expect(button('Save changes')).toBeDisabled()
  await user.clear(title)
  await user.type(title, 'Order twenty hi-vis vests')
  await user.click(button('Save changes'))
  await waitFor(() => expect(button('Save changes')).toBeDisabled())
  await user.click(screen.getByRole('link', { name: 'Back to tasks' }))
  await onStage('Print sign-in sheets for the community garden')
  await user.click(button(/^All \d+ tasks/))
  expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Order twenty hi-vis vests' })).toBeInTheDocument()
})
