import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { countOf, deleteTask, pickFromMenu, renderApp, row } from './renderApp'
import { HttpResponse, db, delay, http, seed, server } from './server'

const THREE = [
  { title: 'Call the food bank', status: 'pending' },
  { title: 'Print sign-in sheets', status: 'in_progress' },
  { title: 'Send thank-you emails', description: 'To last month\u2019s volunteers', status: 'completed' },
]

const addField = () => screen.getByRole('textbox', { name: 'Add a task' })

describe('sign in', () => {
  it('signs in and lists the tasks by status, with Done folded away', async () => {
    seed(THREE)
    const user = userEvent.setup()
    renderApp('/login', { signedIn: false })

    await user.type(screen.getByLabelText('Email'), 'vol@example.com')
    await user.type(screen.getByLabelText('Password'), 'correct-password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'All tasks' })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Call the food bank' })).toBeInTheDocument()
    expect([countOf('All tasks'), countOf('To do'), countOf('In progress'), countOf('Done')]).toEqual([3, 1, 1, 1])
    expect(screen.queryByRole('link', { name: 'Send thank-you emails' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Done/ }))
    expect(screen.getByRole('link', { name: 'Send thank-you emails' })).toBeInTheDocument()
    expect(localStorage.getItem('access_token')).toBeTruthy()
  })

  it('shows the server message for bad credentials and stays on the form', async () => {
    const user = userEvent.setup()
    renderApp('/login', { signedIn: false })
    await user.type(screen.getByLabelText('Email'), 'vol@example.com')
    await user.type(screen.getByLabelText('Password'), 'wrong')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('Incorrect email or password')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
  })

  it('sends a signed-out visitor from the dashboard to sign in', async () => {
    renderApp('/dashboard', { signedIn: false })
    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
  })
})

describe('adding', () => {
  it('adds one task after another with Enter', async () => {
    const user = userEvent.setup()
    renderApp('/dashboard')
    expect(await screen.findByText(/No tasks yet/)).toBeInTheDocument()

    await user.type(addField(), 'Pack food boxes{Enter}')
    expect(await screen.findByRole('link', { name: 'Pack food boxes' })).toBeInTheDocument()
    await waitFor(() => expect(addField()).toHaveValue(''))
    expect(addField()).toHaveFocus()
    await user.type(addField(), 'Label the boxes{Enter}')
    expect(await screen.findByRole('link', { name: 'Label the boxes' })).toBeInTheDocument()
    expect(db.tasks.map((t) => [t.title, t.status])).toEqual([
      ['Pack food boxes', 'pending'],
      ['Label the boxes', 'pending'],
    ])
    expect(countOf('To do')).toBe(2)
  })

  it('takes a description and a status', async () => {
    const user = userEvent.setup()
    renderApp('/dashboard')
    await user.type(addField(), 'Pack food boxes')
    await user.type(screen.getByLabelText('Description'), 'Saturday 10am')
    await user.selectOptions(screen.getByLabelText('Status'), 'In progress')
    await user.click(screen.getByRole('button', { name: 'Add task' }))
    await screen.findByRole('link', { name: 'Pack food boxes' })
    expect(db.tasks[0]).toMatchObject({ description: 'Saturday 10am', status: 'in_progress' })
  })

  it('does not send a blank title', async () => {
    const user = userEvent.setup()
    renderApp('/dashboard')
    await user.type(addField(), '   {Enter}')
    expect(screen.getByRole('button', { name: 'Add task' })).toBeDisabled()
    expect(db.tasks).toHaveLength(0)
  })

  it('keeps the text when adding fails', async () => {
    server.use(http.post('/api/tasks', () => HttpResponse.json({ detail: 'Try later' }, { status: 503 })))
    const user = userEvent.setup()
    renderApp('/dashboard')
    await user.type(addField(), 'Pack food boxes{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent('The task was not added. Try later')
    expect(addField()).toHaveValue('Pack food boxes')
  })

  it('does not lose a task created while the first list request is still in flight', async () => {
    let calls = 0
    server.use(
      http.get('/api/tasks', async () => {
        calls += 1
        if (calls === 1) {
          const snapshot = [...db.tasks] // what the server knew when the request arrived: nothing
          await delay(150)
          return HttpResponse.json(snapshot)
        }
        return HttpResponse.json(db.tasks)
      })
    )
    const user = userEvent.setup()
    renderApp('/dashboard')
    // The field is there while the list is still loading.
    await user.type(addField(), 'Created meanwhile{Enter}')

    // The slow, out-of-date (empty) list arrives afterwards; the new task must still be shown.
    await waitFor(() => expect(calls).toBeGreaterThanOrEqual(2))
    expect(await screen.findByRole('link', { name: 'Created meanwhile' })).toBeInTheDocument()
    expect(screen.queryByText(/No tasks yet/)).not.toBeInTheDocument()
  })
})

describe('moving and finishing', () => {
  it('ticks a task off, and Undo puts it back where it was', async () => {
    seed(THREE)
    const user = userEvent.setup()
    renderApp('/dashboard')
    await user.click(await screen.findByRole('checkbox', { name: 'Done: Print sign-in sheets' }))
    await waitFor(() => expect(db.tasks[1].status).toBe('completed'))
    expect(countOf('Done')).toBe(2)

    await user.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(db.tasks[1].status).toBe('in_progress'))
    expect(screen.getByRole('link', { name: 'Print sign-in sheets' })).toBeInTheDocument()
  })

  it('moves a task from its menu with the keyboard', async () => {
    seed([{ title: 'Walk the dogs' }])
    const user = userEvent.setup()
    renderApp('/dashboard')
    ;(await screen.findByRole('button', { name: 'More for Walk the dogs' })).focus()
    await user.keyboard('{Enter}{ArrowDown}{Enter}')
    await waitFor(() => expect(db.tasks[0].status).toBe('in_progress'))
    expect(countOf('In progress')).toBe(1)

    screen.getByRole('button', { name: 'More for Walk the dogs' }).focus()
    await user.keyboard('{Enter}{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'More for Walk the dogs' })).toHaveFocus()
  })

  it('lists a legacy status under To do and lets the user repair it', async () => {
    seed([{ title: 'Old row', status: 'In Progress' }])
    const user = userEvent.setup()
    renderApp('/dashboard')
    await screen.findByRole('link', { name: 'Old row' })
    expect(countOf('To do')).toBe(1)
    await pickFromMenu(user, 'Old row', 'Move to To do')
    await waitFor(() => expect(db.tasks[0].status).toBe('pending'))
  })

  it('shows the board, adds straight into a column and remembers the view', async () => {
    seed(THREE)
    const user = userEvent.setup()
    renderApp('/dashboard')
    await user.click(await screen.findByRole('button', { name: 'Board' }))
    const column = screen.getByRole('region', { name: /^In progress/ })
    await user.type(within(column).getByRole('textbox', { name: 'Add a task to In progress' }), 'Fix the gate{Enter}')
    expect(await within(column).findByRole('link', { name: 'Fix the gate' })).toBeInTheDocument()
    expect(db.tasks[3].status).toBe('in_progress')
    expect(localStorage.getItem('task-view')).toBe('board')
  })
})

describe('finding', () => {
  it('shows one status at a time and explains an empty one', async () => {
    seed(THREE)
    const user = userEvent.setup()
    renderApp('/dashboard')
    await screen.findByRole('link', { name: 'Call the food bank' })

    await user.click(screen.getByRole('link', { name: /^Done/ }))
    expect(screen.getByRole('heading', { level: 1, name: 'Done' })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Send thank-you emails' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Call the food bank' })).not.toBeInTheDocument()

    await user.click(within(row('Send thank-you emails')).getByRole('checkbox'))
    expect(await screen.findByText('Nothing under Done.')).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: /^All tasks/ }))
    expect(await screen.findByRole('link', { name: 'Call the food bank' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Send thank-you emails' })).toBeInTheDocument()
  })

  it('searches titles and descriptions, including folded tasks', async () => {
    seed(THREE)
    const user = userEvent.setup()
    renderApp('/dashboard')
    await screen.findByRole('link', { name: 'Call the food bank' })
    await user.type(screen.getByRole('searchbox'), 'volunteers thank')
    expect(screen.getByRole('link', { name: 'Send thank-you emails' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Call the food bank' })).not.toBeInTheDocument()
    await user.type(screen.getByRole('searchbox'), 'zzz')
    expect(screen.getByText(/No tasks match/)).toBeInTheDocument()
  })
})

describe('deleting', () => {
  it('asks first, then deletes', async () => {
    seed(THREE)
    const user = userEvent.setup()
    renderApp('/dashboard')
    await screen.findByRole('link', { name: 'Call the food bank' })

    await pickFromMenu(user, 'Call the food bank', 'Delete')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))
    expect(db.tasks).toHaveLength(3)

    await deleteTask(user, 'Call the food bank')
    await waitFor(() => expect(db.tasks).toHaveLength(2))
    expect(screen.queryByRole('link', { name: 'Call the food bank' })).not.toBeInTheDocument()
    expect(countOf('All tasks')).toBe(2)
  })
})

describe('error recovery', () => {
  it('restores the task and explains a failed status change', async () => {
    seed([{ title: 'Walk the dogs', status: 'pending' }])
    server.use(http.patch('/api/tasks/:id', () => HttpResponse.json({ detail: 'Database unavailable' }, { status: 500 })))
    const user = userEvent.setup()
    renderApp('/dashboard')
    await user.click(await screen.findByRole('checkbox', { name: 'Done: Walk the dogs' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Could not update "Walk the dogs"')
    expect(alert).toHaveTextContent('restored to its previous status')
    expect(alert).toHaveTextContent('Database unavailable')
    expect(screen.queryByText('Task done')).not.toBeInTheDocument()
    expect([countOf('To do'), countOf('Done')]).toEqual([1, 0])
    expect(within(row('Walk the dogs')).getByRole('checkbox')).not.toBeChecked()

    // The user can dismiss the message and try again once the server recovers.
    await user.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    server.resetHandlers()
    await user.click(screen.getByRole('checkbox', { name: 'Done: Walk the dogs' }))
    await waitFor(() => expect(db.tasks[0].status).toBe('completed'))
  })

  it('explains a status change when the server cannot be reached', async () => {
    seed([{ title: 'Walk the dogs' }])
    server.use(http.patch('/api/tasks/:id', () => HttpResponse.error()))
    const user = userEvent.setup()
    renderApp('/dashboard')
    await user.click(await screen.findByRole('checkbox', { name: 'Done: Walk the dogs' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be reached')
    expect(countOf('To do')).toBe(1)
  })

  it('puts a task back when deleting it fails', async () => {
    seed([{ title: 'Walk the dogs' }, { title: 'Water the garden' }])
    server.use(http.delete('/api/tasks/:id', () => HttpResponse.json({ detail: 'Nope' }, { status: 500 })))
    const user = userEvent.setup()
    renderApp('/dashboard')
    await screen.findByRole('link', { name: 'Walk the dogs' })
    await deleteTask(user, 'Walk the dogs')

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not delete "Walk the dogs"')
    expect(screen.getByRole('link', { name: 'Walk the dogs' })).toBeInTheDocument()
    expect(countOf('All tasks')).toBe(2)
  })

  it('recovers from a failed load with Try again', async () => {
    seed([{ title: 'Walk the dogs' }])
    server.use(http.get('/api/tasks', () => HttpResponse.json({ detail: 'down' }, { status: 500 }), { once: true }))
    const user = userEvent.setup()
    renderApp('/dashboard')

    expect(await screen.findByText('Failed to load tasks')).toBeInTheDocument()
    expect(screen.queryByText(/No tasks yet/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('link', { name: 'Walk the dogs' })).toBeInTheDocument()
    expect(screen.queryByText('Failed to load tasks')).not.toBeInTheDocument()
  })
})
