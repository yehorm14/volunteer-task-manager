import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { HttpResponse, db, http, seed, server } from './server'
import { deleteTask, renderApp } from './renderApp'
import { navigation } from '../services/api'

let toLogin: MockInstance

beforeEach(() => {
  toLogin = vi.spyOn(navigation, 'toLogin').mockImplementation(() => {})
})

describe('401 handling', () => {
  it('keeps a wrong-password error on the login form without navigating', async () => {
    const user = userEvent.setup()
    renderApp('/login', { signedIn: false })
    await user.type(screen.getByLabelText('Email'), 'vol@example.com')
    await user.type(screen.getByLabelText('Password'), 'wrong')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('Incorrect email or password')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveValue('vol@example.com')
    expect(toLogin).not.toHaveBeenCalled()
  })

  it('still signs out and redirects when a stored session expires', async () => {
    server.use(http.get('/api/tasks', () => HttpResponse.json({ detail: 'Token expired' }, { status: 401 })))
    renderApp('/dashboard')

    await vi.waitFor(() => expect(toLogin).toHaveBeenCalledTimes(1))
    expect(localStorage.getItem('access_token')).toBeNull()
  })
})

describe('deleting an open task', () => {
  it('puts the task back in the list when the server refuses', async () => {
    seed([{ title: 'Call the shelter' }])
    server.use(http.delete('/api/tasks/:id', () => HttpResponse.json({ detail: 'Database is busy' }, { status: 500 }), { once: true }))
    const user = userEvent.setup()
    renderApp('/tasks/1')

    const edit = await screen.findByRole('dialog', { name: 'Edit task' })
    await user.click(await within(edit).findByRole('button', { name: 'Delete' }))
    await user.click(within(screen.getByRole('dialog', { name: 'Delete this task?' })).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByText(/Could not delete "Call the shelter"\. It is back in your list\. Database is busy/)).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await deleteTask(user, 'Call the shelter')
    await vi.waitFor(() => expect(db.tasks).toHaveLength(0))
  })
})

describe('readable errors (issue #76)', () => {
  it('shows a validation message on login instead of the raw detail array', async () => {
    server.use(
      http.post('/api/auth/login', () =>
        HttpResponse.json(
          { detail: [{ loc: ['body', 'username'], msg: 'Field required', type: 'missing' }] },
          { status: 422 }
        )
      )
    )
    const user = userEvent.setup()
    renderApp('/login', { signedIn: false })
    await user.type(screen.getByLabelText('Email'), 'vol@example.com')
    await user.type(screen.getByLabelText('Password'), 'x')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('Field required')).toBeInTheDocument()
  })

  it('says "not found" on task detail only for a 404', async () => {
    server.use(http.get('/api/tasks/:id', () => HttpResponse.json({ detail: 'Task not found' }, { status: 404 })))
    renderApp('/tasks/99')
    expect(await screen.findByText('Task not found or you do not have access.')).toBeInTheDocument()
  })

  it('shows a retryable message on task detail for a server or network error', async () => {
    server.use(http.get('/api/tasks/:id', () => HttpResponse.json({ detail: 'Database is busy' }, { status: 500 })))
    renderApp('/tasks/1')
    expect(await screen.findByText(/The task could not be loaded\. Database is busy/)).toBeInTheDocument()
    expect(screen.queryByText(/not found/i)).not.toBeInTheDocument()

    server.use(http.get('/api/tasks/:id', () => HttpResponse.error()))
    renderApp('/tasks/2')
    expect(await screen.findByText(/The server could not be reached/)).toBeInTheDocument()
  })
})
