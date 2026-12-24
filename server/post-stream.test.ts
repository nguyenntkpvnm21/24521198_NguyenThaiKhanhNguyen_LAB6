import { expect, it, vi } from 'vitest'
import type { Connection } from 'mongoose'
import { demoTracker } from './tracker-contracts.js'
import { startPostStream } from './post-stream.js'
it('uses the native DB cursor, delivers the first tryNext event, retries and closes without dropping it', async () => {
  let finish: (value: null) => void = () => {}
  const event = {
    _id: { _data: 'fixture-resume' },
    operationType: 'insert',
    ns: { coll: 'lab6_bonus_posts' },
    fullDocument: {
      _id: 'fixture',
      authorUid: 'fixture',
      username: 'Demo',
      caption: 'Fixture',
      mediaUrl: 'https://example.test/demo.png',
      mediaIntentId: 'fixture',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  }
  const cursor = {
    tryNext: vi
      .fn()
      .mockResolvedValueOnce(event)
      .mockImplementation(
        () =>
          new Promise((resolve) => {
            finish = resolve
          }),
      ),
    close: vi.fn(async () => {
      finish(null)
    }),
  }
  const native = vi.fn(() => cursor),
    wrapper = vi.fn(() => {
      throw Error('Wrapper must not be used')
    })
  const connection = {
    name: 'lab6',
    watch: wrapper,
    db: {
      command: async () => ({ operationTime: { fixture: true } }),
      watch: native,
    },
  } as unknown as Connection
  const publish = vi
      .fn()
      .mockRejectedValueOnce(Error('fixture transient'))
      .mockResolvedValue(undefined),
    resync = vi.fn(async () => {})
  const stream = startPostStream(
    connection,
    'lab6_bonus_posts',
    publish,
    resync,
  )
  await vi.waitFor(() => expect(publish).toHaveBeenCalledTimes(2), {
    timeout: 3000,
  })
  expect(wrapper).not.toHaveBeenCalled()
  expect(native).toHaveBeenCalledTimes(1)
  expect(resync).toHaveBeenCalledTimes(1)
  expect(publish).toHaveBeenLastCalledWith(
    expect.objectContaining({ _id: 'fixture' }),
  )
  await stream.close()
  expect(stream.state()).toBe('stopped')
  expect(cursor.close).toHaveBeenCalled()
})

it('routes tracker outbox inserts to the validated delta publisher and closes the cursor', async () => {
  let release: (value: null) => void = () => {}
  const delta = demoTracker(new Date('2026-12-24T00:00:00.000Z'))
  const cursor = {
    tryNext: vi
      .fn()
      .mockResolvedValueOnce({
        _id: { _data: 'tracker' },
        operationType: 'insert',
        ns: { coll: 'lab6_bonus_events' },
        fullDocument: { delta },
      })
      .mockImplementation(
        () =>
          new Promise((resolve) => {
            release = resolve
          }),
      ),
    close: vi.fn(async () => {
      release(null)
    }),
  }
  const connection = {
    name: 'lab6',
    db: {
      command: async () => ({ operationTime: { fixture: true } }),
      watch: () => cursor,
    },
  } as unknown as Connection
  const posts = vi.fn(),
    tracker = vi.fn(async () => {})
  const stream = startPostStream(
    connection,
    'lab6_bonus_posts',
    posts,
    undefined,
    tracker,
  )
  await vi.waitFor(() => expect(tracker).toHaveBeenCalledWith(delta))
  expect(posts).not.toHaveBeenCalled()
  await stream.close()
  expect(cursor.close).toHaveBeenCalled()
})
