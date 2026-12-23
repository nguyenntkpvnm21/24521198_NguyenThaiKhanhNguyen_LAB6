import { z } from 'zod'

export const TRACKER_ID = 'man-dan-fc-demo' as const
export const TRACKER_EVENT = 'tracker-updated'
const time = z.iso.datetime({ offset: true })
export const matchSchema = z.object({
  id: z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/), playedAt: time, updatedAt: time,
  opponent: z.string().trim().min(1).max(60), status: z.enum(['scheduled', 'live', 'finished']),
  goalsFor: z.number().int().min(0).max(99).nullable(), goalsAgainst: z.number().int().min(0).max(99).nullable(),
}).strict().refine(m => m.status !== 'finished' || (m.goalsFor !== null && m.goalsAgainst !== null), 'Finished matches require scores')
export const standingSchema = z.object({
  position: z.number().int().positive(), totalTeams: z.number().int().min(2).max(100),
  previousPosition: z.number().int().positive().nullable(),
}).strict().refine(s => s.position <= s.totalTeams && (s.previousPosition === null || s.previousPosition <= s.totalTeams), 'Rank exceeds team count')
export const trackerSchema = z.object({
  clubId: z.literal(TRACKER_ID), isDemo: z.literal(true), version: z.number().int().nonnegative(),
  updatedAt: time, matches: z.array(matchSchema).max(200), standing: standingSchema,
}).strict()
// Delta contains changed matches only; per-match updatedAt and standing version
// allow independent out-of-order merges without refetching the dashboard/feed.
export const trackerDeltaSchema = trackerSchema.extend({ matches: z.array(matchSchema).max(10) })
export type Match = z.infer<typeof matchSchema>
export type Tracker = z.infer<typeof trackerSchema>
export type TrackerDelta = z.infer<typeof trackerDeltaSchema>
export function normalizeMatches(input: Match[]): Match[] {
  const unique = new Map<string, Match>()
  for (const match of input) {
    const old = unique.get(match.id)
    if (!old || Date.parse(match.updatedAt) > Date.parse(old.updatedAt) ||
      (Date.parse(match.updatedAt) === Date.parse(old.updatedAt) && JSON.stringify(match) > JSON.stringify(old))) unique.set(match.id, match)
  }
  return [...unique.values()].sort((a, b) => Date.parse(a.playedAt) - Date.parse(b.playedAt) || a.id.localeCompare(b.id))
}
export function resultOf(m: Match): 'win' | 'draw' | 'loss' | null {
  if (m.status !== 'finished' || m.goalsFor === null || m.goalsAgainst === null) return null
  return m.goalsFor > m.goalsAgainst ? 'win' : m.goalsFor === m.goalsAgainst ? 'draw' : 'loss'
}
export function summarizeTracker(state: Tracker) {
  const recent = normalizeMatches(state.matches).filter(m => m.status === 'finished').reverse()
  let losingStreak = 0
  for (const match of recent) { if (resultOf(match) !== 'loss') break; losingStreak++ }
  return { recent, losingStreak, penultimate: state.standing.position === state.standing.totalTeams - 1,
    rankChange: state.standing.previousPosition === null ? null : state.standing.previousPosition - state.standing.position }
}
export function reconcileTracker(current: Tracker | null, input: unknown): Tracker {
  const incoming = trackerDeltaSchema.parse(input)
  if (!current) return { ...incoming, matches: normalizeMatches(incoming.matches) }
  const matches = normalizeMatches([...current.matches, ...incoming.matches])
  const header = incoming.version > current.version ? incoming : current
  if (header === current && JSON.stringify(matches) === JSON.stringify(current.matches)) return current
  return trackerSchema.parse({ ...header, matches })
}
export function demoTracker(now = new Date()): Tracker {
  const stamp = now.toISOString()
  const scores = [[2, 0], [1, 1], [0, 1], [1, 3], [0, 2]]
  const matches: Match[] = scores.map(([goalsFor, goalsAgainst], i) => ({
    id: `demo-round-${i + 1}`, playedAt: new Date(now.getTime() - (6 - i) * 86400000).toISOString(),
    updatedAt: stamp, opponent: ['North FC', 'River FC', 'Park FC', 'City FC', 'United FC'][i],
    status: 'finished', goalsFor, goalsAgainst,
  }))
  matches.push({ id: 'demo-upcoming', playedAt: new Date(now.getTime() + 86400000).toISOString(), updatedAt: stamp, opponent: 'Harbor FC', status: 'scheduled', goalsFor: null, goalsAgainst: null })
  return trackerSchema.parse({ clubId: TRACKER_ID, isDemo: true, version: 1, updatedAt: stamp, matches, standing: { position: 9, totalTeams: 10, previousPosition: 8 } })
}
