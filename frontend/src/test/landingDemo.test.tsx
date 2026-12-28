import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { HttpResponse, fakeToken, http, seed, server } from './server'
import { renderApp } from './renderApp'

// DEMO_ENABLED is read from the build environment once, so this file turns it on for every test in it.
vi.mock('../services/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/api')>()),
  DEMO_ENABLED: true,
}))

describe('landing with the sample workspace enabled', () => {
  it('shows the demo button and opens the read-only workspace', async () => {
    server.use(
      http.post('/api/auth/demo', () => HttpResponse.json({ access_token: fakeToken('demo@example.com'), token_type: 'bearer' }))
    )
    seed([{ title: 'Walk the dogs', description: 'Before noon' }])
    const user = userEvent.setup()
    renderApp('/', { signedIn: false })

    await user.click(await screen.findByRole('button', { name: 'Try the sample workspace' }))
    expect(await screen.findByText(/This is a read-only sample/)).toBeInTheDocument()
    await user.click(await screen.findByRole('link', { name: 'Walk the dogs' }))
    expect(within(screen.getByRole('dialog', { name: 'Walk the dogs' })).getByText('Before noon')).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { hidden: true })).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Add|More for|Save|Delete|category/, hidden: true })
    ).not.toBeInTheDocument()
  })
})
