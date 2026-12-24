import mongoose from 'mongoose'
import { setServers } from 'node:dns'
import { randomUUID } from 'node:crypto'
import Pusher from 'pusher'
import { z } from 'zod'
import { createTrackerStore } from './tracker-repository.js'
import { demoTracker, TRACKER_EVENT, trackerSchema, type Tracker } from './tracker-contracts.js'

// Server/operator CLI only. No HTTP mutation route or client-side provider secrets.
export async function runDemo(args: string[], bonus = false) {
  const command = z.enum(['seed', 'update', 'replay']).parse(args[0])
  const required = bonus ? ['MONGODB_URI'] : ['MONGODB_URI', 'PUSHER_APP_ID', 'PUSHER_KEY', 'PUSHER_SECRET', 'PUSHER_CLUSTER']
  if (required.some(name => !process.env[name])) throw new Error('Demo configuration missing')
  if (process.env.DNS_SERVERS) setServers(process.env.DNS_SERVERS.split(',').map(s => s.trim()))
  const connection = mongoose.createConnection(process.env.MONGODB_URI!, { dbName: 'lab6', serverSelectionTimeoutMS: 8000, bufferCommands: false })
  try {
    await connection.asPromise()
    const store = createTrackerStore(connection, bonus)
    let state: Tracker
    if (command === 'seed') state = await store.seed(demoTracker())
    else {
      const current = await store.read()
      if (!current) throw new Error('Seed demo first')
      state = current
      if (command === 'update') {
        const outcome = z.enum(['loss', 'draw', 'win']).parse(args[1] ?? 'loss')
        const position = z.coerce.number().int().positive().max(current.standing.totalTeams).parse(args[2] ?? current.standing.position)
        const now = new Date().toISOString()
        const match = { id: `demo-${randomUUID()}`, playedAt: now, updatedAt: now, opponent: 'Demo Athletic', status: 'finished' as const,
          goalsFor: outcome === 'win' ? 2 : outcome === 'draw' ? 1 : 0, goalsAgainst: outcome === 'win' ? 0 : outcome === 'draw' ? 1 : 2 }
        state = trackerSchema.parse({ ...current, version: current.version + 1, updatedAt: now, matches: [...current.matches, match],
          standing: { ...current.standing, previousPosition: current.standing.position, position } })
        if (!await store.replace(current.version, state)) throw new Error('Concurrent demo update; retry explicitly')
      }
    }
    if (bonus) { if (command === 'replay') await store.replay!(); return { command, clubId:state.clubId, version:state.version, matchCount:state.matches.length, latestMatchId:state.matches.at(-1)?.id, persisted:true, realtimePublished:null, publication:'transactional Mongo outbox -> Change Streams only' } }
    const pusher = new Pusher({ appId: process.env.PUSHER_APP_ID!, key: process.env.PUSHER_KEY!, secret: process.env.PUSHER_SECRET!, cluster: process.env.PUSHER_CLUSTER!, useTLS: true, timeout: 8000 })
    // Always publish AFTER persistence. Replay republishes existing version only.
    await pusher.trigger('lab6-evidence', TRACKER_EVENT, { ...state, matches: command === 'seed' ? state.matches.slice(-10) : state.matches.slice(-1) })
    return { command, clubId: state.clubId, version: state.version, matchCount: state.matches.length, latestMatchId: state.matches.at(-1)?.id, persisted: true, realtimePublished: true }
  } finally { await connection.close() }
}
