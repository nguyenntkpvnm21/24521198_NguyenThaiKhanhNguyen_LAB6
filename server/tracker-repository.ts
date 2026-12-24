import { createBonusTrackerStore } from './bonus-tracker-store.js'
import mongoose, { type Connection } from 'mongoose'
import { TRACKER_ID, trackerSchema, type Tracker } from './tracker-contracts.js'
export interface TrackerStore {
  replay?(): Promise<void>
  read(): Promise<Tracker | null>
  seed(state: Tracker): Promise<Tracker>
  replace(expectedVersion: number, state: Tracker): Promise<boolean>
}
export function createTrackerStore(connection: Connection, bonus = false): TrackerStore {
  if (bonus) return createBonusTrackerStore(connection)
  const schema = new mongoose.Schema({ _id: String, version: { type: Number, required: true }, state: { type: mongoose.Schema.Types.Mixed, required: true } },
    { collection: 'lab6_tracker', timestamps: true, bufferCommands: false })
  const Model = connection.model('DemoTracker', schema)
  const read = async () => {
    const doc = await Model.findById(TRACKER_ID).lean()
    return doc ? trackerSchema.parse(doc.state) : null
  }
  return {
    read,
    async seed(input) {
      const state = trackerSchema.parse(input)
      await Model.updateOne({ _id: TRACKER_ID }, { $setOnInsert: { state, version: state.version } }, { upsert: true })
      return (await read())!
    },
    async replace(expectedVersion, input) {
      const state = trackerSchema.parse(input)
      if (state.version !== expectedVersion + 1) throw new Error('Invalid demo version transition')
      const result = await Model.updateOne({ _id: TRACKER_ID, version: expectedVersion }, { $set: { state, version: state.version } })
      return result.modifiedCount === 1
    },
  }
}
