import { StrictMode, useState } from 'react'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { usePusherDelta } from './usePusherDelta'
import type { Post } from '../lib/schemas'

type Handler = (payload: unknown) => void
const transport = vi.hoisted(() => ({ instances: [] as Array<{
  handlers: Map<string, Handler>; connectionHandlers: Map<string, Handler>;
  channel: { bind: ReturnType<typeof vi.fn>; unbind: ReturnType<typeof vi.fn> };
  connection: { bind: ReturnType<typeof vi.fn>; unbind: ReturnType<typeof vi.fn> };
  unsubscribe: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn>;
}> }))
vi.mock('../lib/config', () => ({ pusherSettings: { key: 'public-test', cluster: 'ap1', channel: 'lab6-evidence', event: 'post-created' } }))
vi.mock('pusher-js', () => ({ default: class {
  handlers = new Map<string, Handler>()
  connectionHandlers = new Map<string, Handler>()
  channel = { bind: vi.fn((name: string, fn: Handler) => this.handlers.set(name, fn)), unbind: vi.fn((name: string) => this.handlers.delete(name)) }
  connection = { bind: vi.fn((name: string, fn: Handler) => this.connectionHandlers.set(name, fn)), unbind: vi.fn((name: string) => this.connectionHandlers.delete(name)) }
  unsubscribe = vi.fn()
  disconnect = vi.fn()
  subscribe() { return this.channel }
  constructor() { transport.instances.push(this) }
} }))
const post: Post = { _id: 'new-1', author: 'Demo', createdAt: '2026-12-11T00:00:00Z', caption: 'Demo context', verification: 'unverified', isDemo: true }
function Harness() {
  const [posts, setPosts] = useState<Post[]>([{ ...post, _id: 'existing' }])
  const [draft, setDraft] = useState('')
  const [liked, setLiked] = useState(false)
  const [verified, setVerified] = useState(false)
  const status = usePusherDelta(setPosts)
  return <><input aria-label="draft" value={draft} onChange={(event) => setDraft(event.target.value)} /><button onClick={() => setLiked(!liked)}>Like {String(liked)}</button><button onClick={() => setVerified(!verified)}>Verify {String(verified)}</button><p>{status}</p>{posts.map((item) => <p key={item._id}>{item._id}</p>)}</>
}
beforeEach(() => { transport.instances.length = 0 })
afterEach(() => vi.restoreAllMocks())
it('validates deltas, prepends new posts, deduplicates and keeps connection stable', async () => {
  const view = render(<StrictMode><Harness /></StrictMode>)
  await waitFor(() => expect(transport.instances).toHaveLength(1))
  const client = transport.instances[0]!
  const receive = client.handlers.get('post-created')!
  const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Unexpected feed refetch'))
  act(() => { receive(null); receive({ ...post, createdAt: 'invalid' }); receive({ ...post, caption: '' }) })
  expect(screen.queryByText('new-1')).not.toBeInTheDocument()
  act(() => { receive(post); receive(post); receive({ ...post, _id: 'new-2' }) })
  expect(screen.getAllByText('new-1')).toHaveLength(1)
  const ids = screen.getAllByText(/^(new-|existing)/).map((node) => node.textContent)
  expect(ids).toEqual(['new-2', 'new-1', 'existing'])
  expect(fetchSpy).not.toHaveBeenCalled()
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('draft'), 'caption changes')
  await user.click(screen.getByRole('button', { name: 'Like false' }))
  await user.click(screen.getByRole('button', { name: 'Verify false' }))
  expect(transport.instances).toHaveLength(1)
  act(() => client.handlers.get('pusher:subscription_succeeded')?.({}))
  expect(screen.getByText('live')).toBeInTheDocument()
  view.unmount()
  expect(client.channel.unbind).toHaveBeenCalledTimes(3)
  expect(client.connection.unbind).toHaveBeenCalledTimes(2)
  expect(client.unsubscribe).toHaveBeenCalledWith('lab6-evidence')
  expect(client.disconnect).toHaveBeenCalledTimes(1)
  expect(client.handlers.size).toBe(0)
  expect(client.connectionHandlers.size).toBe(0)
  // Late callbacks from a disposed client cannot apply another delta.
  act(() => receive({ ...post, _id: 'too-late' }))
})
it('exposes connection failure and recovers after a subscription succeeds', async () => {
  render(<Harness />)
  await waitFor(() => expect(transport.instances).toHaveLength(1))
  const client = transport.instances[0]!
  act(() => client.handlers.get('pusher:subscription_error')?.({}))
  expect(screen.getByText('error')).toBeInTheDocument()
  act(() => client.handlers.get('pusher:subscription_succeeded')?.({}))
  expect(screen.getByText('live')).toBeInTheDocument()
})

it('routes tracker events on the same connection and removes its handler on cleanup', async () => {
  const onTracker = vi.fn()
  const setPosts = vi.fn()
  function TrackerHarness() { usePusherDelta(setPosts, onTracker); return null }
  const view = render(<TrackerHarness />)
  await waitFor(() => expect(transport.instances).toHaveLength(1))
  const client = transport.instances[0]!
  const receive = client.handlers.get('tracker-updated')!
  act(() => receive({ version: 2 }))
  expect(onTracker).toHaveBeenCalledWith({ version: 2 }); expect(setPosts).not.toHaveBeenCalled()
  view.unmount()
  expect(client.handlers.size).toBe(0); expect(client.disconnect).toHaveBeenCalledTimes(1)
  act(() => receive({ version: 3 })); expect(onTracker).toHaveBeenCalledTimes(1)
})
