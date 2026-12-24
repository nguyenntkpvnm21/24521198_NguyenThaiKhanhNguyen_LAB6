import mongoose, { type Connection } from 'mongoose'
import { randomUUID } from 'node:crypto'
import {
  TRACKER_ID,
  trackerSchema,
  trackerDeltaSchema,
  type Tracker,
} from './tracker-contracts.js'
import type { TrackerStore } from './tracker-repository.js'
export function createBonusTrackerStore(connection: Connection): TrackerStore {
  if (connection.name !== 'lab6') throw Error('BONUS_DATABASE_REQUIRED')
  const Model = connection.model(
    'BonusTracker',
    new mongoose.Schema(
      {
        _id: String,
        version: { type: Number, required: true },
        state: { type: mongoose.Schema.Types.Mixed, required: true },
      },
      {
        collection: 'lab6_bonus_tracker',
        timestamps: true,
        bufferCommands: false,
      },
    ),
  )
  const Event = connection.model(
    'BonusTrackerEvent',
    new mongoose.Schema(
      {
        _id: String,
        delta: { type: mongoose.Schema.Types.Mixed, required: true },
        expiresAt: { type: Date, required: true },
      },
      {
        collection: 'lab6_bonus_events',
        timestamps: true,
        bufferCommands: false,
      },
    ),
  )
  Event.schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })
  const read = async () => {
    const row = await Model.findById(TRACKER_ID).lean()
    return row ? trackerSchema.parse(row.state) : null
  }
  const event = (state: Tracker, previous: Tracker | null) => {
    if (
      previous?.matches.some(
        (match) => !state.matches.some((next) => next.id === match.id),
      )
    )
      throw Error('TRACKER_REMOVAL_UNSUPPORTED')
    const changed = state.matches.filter(
      (match) =>
        !previous?.matches.some(
          (old) =>
            old.id === match.id &&
            JSON.stringify(old) === JSON.stringify(match),
        ),
    )
    return {
      _id: randomUUID(),
      delta: trackerDeltaSchema.parse({ ...state, matches: changed }),
      expiresAt: new Date(Date.now() + 7 * 86400000),
    }
  }
  return {
    read,
    async seed(input) {
      const state = trackerSchema.parse(input)
      await Promise.all([Model.init(), Event.init()])
      const session = await connection.startSession()
      try {
        await session.withTransaction(async () => {
          const old = await Model.findById(TRACKER_ID).session(session).lean()
          if (old) return
          await Model.create(
            [{ _id: TRACKER_ID, version: state.version, state }],
            { session },
          )
          await Event.create([event(state, null)], { session })
        })
        return (await read())!
      } finally {
        await session.endSession()
      }
    },
    async replace(expectedVersion, input) {
      const state = trackerSchema.parse(input)
      if (state.version !== expectedVersion + 1)
        throw Error('INVALID_TRACKER_VERSION')
      await Promise.all([Model.init(), Event.init()])
      const session = await connection.startSession()
      let changed = false
      try {
        await session.withTransaction(async () => {
          changed = false
          const old = await Model.findOne({
            _id: TRACKER_ID,
            version: expectedVersion,
          })
            .session(session)
            .lean()
          if (!old) return
          const nextEvent = event(state, trackerSchema.parse(old.state))
          const result = await Model.updateOne(
            { _id: TRACKER_ID, version: expectedVersion },
            { $set: { state, version: state.version } },
            { session },
          )
          if (!result.modifiedCount) return
          await Event.create([nextEvent], { session })
          changed = true
        })
        return changed
      } finally {
        await session.endSession()
      }
    },
    async replay() {
      const state = await read()
      if (!state) throw Error('SEED_REQUIRED')
      await Event.init()
      await Event.create({
        _id: randomUUID(),
        delta: trackerDeltaSchema.parse({
          ...state,
          matches: state.matches.slice(-1),
        }),
        expiresAt: new Date(Date.now() + 7 * 86400000),
      })
    },
  }
}
