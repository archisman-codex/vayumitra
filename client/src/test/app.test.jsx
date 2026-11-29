import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { describe, expect, it, vi } from 'vitest'
import App from '@/App'

const jsonResponse = (body, status = 200) => new Response(JSON.stringify(body), { status })

// Colour contrast needs real rendering, so it is checked in a browser instead.
const violations = async () => {
  const result = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } })
  return result.violations.map((v) => `${v.id}: ${v.nodes[0].html}`)
}

const openTab = async (user, name) => {
  await user.click(screen.getByRole('tab', { name }))
}

describe('App', () => {
  it('starts dark and remembers the light theme', async () => {
    const user = userEvent.setup()
    render(<App />)
    expect(document.documentElement).toHaveClass('dark')
    await user.click(screen.getByRole('button', { name: 'Switch to light mode' }))
    expect(document.documentElement).not.toHaveClass('dark')
    expect(localStorage.getItem('vayumitra-dark')).toBe('false')
  })

  it('updates AQI when the city changes', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.selectOptions(screen.getByLabelText('City'), 'delhi')
    expect(screen.getAllByText(/Severe/).length).toBeGreaterThan(0)
  })

  it('sends the profile to the advisor and shows the answer', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ answer: 'Walk at noon', source: 'ai' }))
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'asthma' }))
    await user.type(screen.getByLabelText('Question'), 'Can I walk?')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByText('Walk at noon')).toBeInTheDocument()
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(sent).toMatchObject({ city: 'Kolkata', question: 'Can I walk?' })
    expect(sent.profile.groups).toEqual(['asthma'])
  })

  it('shows the server error message', async () => {
    vi.stubGlobal('fetch', async () => jsonResponse({ error: 'Too many requests.' }, 429))
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'DIY purifier' }))
    expect(await screen.findByText(/Too many requests/)).toBeInTheDocument()
  })

  it('tracks checklist progress', async () => {
    const user = userEvent.setup()
    render(<App />)
    await openTab(user, /Daily Routines/)
    await user.click(screen.getAllByRole('checkbox')[0])
    expect(screen.getByRole('heading', { name: 'Checklist 1/6' })).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '17')
  })

  it('lowers the indoor estimate when a purifier is added', async () => {
    const user = userEvent.setup()
    render(<App />)
    await openTab(user, /Indoor Hacks/)
    const estimate = () =>
      Number(
        screen.getByRole('heading', { name: /Estimated indoor/ }).textContent.match(/: (\d+)/)[1],
      )
    await screen.findByRole('heading', { name: /Estimated indoor/ })
    const before = estimate()
    await user.click(screen.getByRole('switch', { name: /HEPA/ }))
    expect(estimate()).toBeLessThan(before)
  })

  it('copies the neighbourhood notice', async () => {
    const user = userEvent.setup()
    const write = vi.spyOn(navigator.clipboard, 'writeText')
    render(<App />)
    await openTab(user, /Impact/)
    await user.click(await screen.findByRole('button', { name: 'Copy notice' }))
    expect(write).toHaveBeenCalledWith(expect.stringContaining('RWA Clean-Air Notice — Kolkata'))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument())
  })

  it('has no automated accessibility violations on any tab', async () => {
    const user = userEvent.setup()
    render(<App />)
    expect(await violations()).toEqual([])
    for (const [name, ready] of [
      [/Daily Routines/, /Checklist/],
      [/Indoor Hacks/, /Interventions/],
      [/Impact/, /Commute switch/],
    ]) {
      await openTab(user, name)
      await screen.findByRole('heading', { name: ready })
      expect(await violations()).toEqual([])
    }
  }, 30000)
})
