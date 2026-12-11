import { StrictMode, useState } from 'react'
import { act, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { useAuth } from './useAuth'

const sdk = vi.hoisted(() => ({
  subscribe: vi.fn(), createAccount: vi.fn(), login: vi.fn(), logout: vi.fn(), profile: vi.fn(),
  unsubscribers: [] as ReturnType<typeof vi.fn>[], active: new Set<object>(),
}))
vi.mock('../lib/firebase', () => ({ auth: {} }))
vi.mock('firebase/auth', () => ({
  onAuthStateChanged: sdk.subscribe,
  createUserWithEmailAndPassword: sdk.createAccount, signInWithEmailAndPassword: sdk.login, signOut: sdk.logout, updateProfile: sdk.profile,
}))
beforeEach(() => {
  sdk.active.clear()
  sdk.unsubscribers.length = 0
  sdk.subscribe.mockImplementation((_auth, next: (user: null) => void) => {
    const token = {}
    sdk.active.add(token)
    next(null)
    const unsubscribe = vi.fn(() => sdk.active.delete(token))
    sdk.unsubscribers.push(unsubscribe)
    return unsubscribe
  })
})
function Harness() {
  const session = useAuth()
  const [values, setValues] = useState({ name: '', email: '', password: '' })
  return <div>{Object.entries(values).map(([field, value]) => <label key={field}>{field}<input value={value} onChange={(event) => setValues({ ...values, [field]: event.target.value })} /></label>)}<span>{session.initializing ? 'loading' : 'ready'}</span></div>
}
it('keeps one active listener during typing and cleans both StrictMode lifetimes', async () => {
  const view = render(<StrictMode><Harness /></StrictMode>)
  const user = userEvent.setup()
  expect(screen.getByText('ready')).toBeInTheDocument()
  expect(sdk.subscribe).toHaveBeenCalledTimes(2)
  expect(sdk.unsubscribers[0]).toHaveBeenCalledTimes(1)
  expect(sdk.active.size).toBe(1)
  await user.type(screen.getByLabelText('name'), 'Demo name')
  await user.type(screen.getByLabelText('email'), 'person@example.com')
  await user.type(screen.getByLabelText('password'), 'password123')
  expect(sdk.subscribe).toHaveBeenCalledTimes(2)
  view.unmount()
  expect(sdk.active.size).toBe(0)
  expect(sdk.unsubscribers.every((unsubscribe) => unsubscribe.mock.calls.length === 1)).toBe(true)
})
it('uses modular SDK actions and refreshes the displayed profile after registration', async () => {
  const account = { uid: 'test-user', email: 'person@example.com', displayName: null as string | null }
  sdk.createAccount.mockResolvedValue({ user: account })
  sdk.profile.mockImplementation(async (user: typeof account, update: { displayName: string }) => { Object.assign(user, update) })
  sdk.login.mockResolvedValue({ user: account })
  sdk.logout.mockResolvedValue(undefined)
  const { result } = renderHook(useAuth)
  await act(async () => {
    expect(await result.current.register({ displayName: 'Demo Name', email: 'person@example.com', password: 'password123' })).toBeNull()
  })
  expect(sdk.createAccount).toHaveBeenCalledWith({}, 'person@example.com', 'password123')
  expect(sdk.profile).toHaveBeenCalledWith(account, { displayName: 'Demo Name' })
  expect(result.current.user?.displayName).toBe('Demo Name')
  await act(async () => { await result.current.login({ email: 'person@example.com', password: 'password123' }); await result.current.logout() })
  expect(sdk.login).toHaveBeenCalledWith({}, 'person@example.com', 'password123')
  expect(sdk.logout).toHaveBeenCalledWith({})
  expect(sdk.subscribe).toHaveBeenCalledTimes(1)
})
