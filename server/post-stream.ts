import { trackerDeltaSchema, type TrackerDelta } from './tracker-contracts.js'
import type { Connection, mongo } from 'mongoose'
import { postDto, type StoredPost } from './contracts.js'
export function startPostStream(
  connection: Connection,
  collection: string,
  publish: (post: ReturnType<typeof postDto>) => Promise<unknown>,
  resync?: () => Promise<unknown>,
  publishTracker?: (delta: TrackerDelta) => Promise<unknown>,
) {
  if (connection.name !== 'lab6' || collection !== 'lab6_bonus_posts')
    throw Error('BONUS_NAMESPACE_REQUIRED')
  let startAtOperationTime: mongo.Timestamp | undefined
  let stopped = false,
    stream: mongo.ChangeStream | undefined,
    resumeAfter: mongo.ResumeToken | undefined,
    status = 'starting'
  let lastDiagnostic = ''
  const controller = new AbortController()
  const delay = () =>
    new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer)
        controller.signal.removeEventListener('abort', done)
        resolve()
      }
      const timer = setTimeout(done, 750)
      controller.signal.addEventListener('abort', done, { once: true })
      if (stopped) done()
    })
  const task = (async () => {
    while (!stopped) {
      try {
        if (!startAtOperationTime) {
          const hello = await connection.db!.command({ hello: 1 })
          startAtOperationTime = hello.operationTime
          if (!startAtOperationTime) throw Error('REPLICA_SET_REQUIRED')
        }
        stream = connection.db!.watch(
          [
            {
              $match: {
                'ns.coll': { $in: [collection, 'lab6_bonus_events'] },
                operationType: 'insert',
              },
            },
          ],
          {
            fullDocument: 'updateLookup',
            maxAwaitTimeMS: 1000,
            ...(resumeAfter ? { resumeAfter } : { startAtOperationTime }),
          },
        )
        // Establish the cursor before allowing the producer to report ready.
        let pending = await stream.tryNext()
        if (resync) await resync()
        status = 'live'
        while (!stopped) {
          const event = pending ?? (await stream.tryNext())
          pending = null
          if (!event) continue
          if (stopped) break
          if (event.operationType !== 'insert') continue
          const document = event.fullDocument as unknown as StoredPost
          while (!stopped) {
            try {
              if (event.ns.coll === 'lab6_bonus_events') {
                if (!publishTracker) throw Error('TRACKER_PUBLISHER_REQUIRED')
                await publishTracker(
                  trackerDeltaSchema.parse(
                    (event.fullDocument as Record<string, unknown>).delta,
                  ),
                )
              } else await publish(postDto(document))
              resumeAfter = event._id
              status = 'live'
              break
            } catch {
              status = 'retrying'
              await delay()
            }
          }
        }
      } catch (error) {
        const value = error && typeof error === 'object' ? error : {}
        const name =
          'name' in value &&
          [
            'MongoServerError',
            'MongoNetworkError',
            'MongoCursorInUseError',
            'TypeError',
          ].includes(String(value.name))
            ? String(value.name)
            : 'STREAM_UNAVAILABLE'
        const code =
          'code' in value && typeof value.code === 'number' ? value.code : null
        const diagnostic = JSON.stringify({
          component: 'bonus-change-stream',
          name,
          code,
        })
        if (!stopped && diagnostic !== lastDiagnostic) {
          console.error(diagnostic)
          lastDiagnostic = diagnostic
        }
        if (!stopped) {
          status = 'reconnecting'
          await delay()
        }
      } finally {
        await stream?.close().catch(() => {})
      }
    }
    status = 'stopped'
  })()
  return {
    state: () => status,
    close: async () => {
      stopped = true
      controller.abort()
      await stream?.close().catch(() => {})
      await task
    },
  }
}
