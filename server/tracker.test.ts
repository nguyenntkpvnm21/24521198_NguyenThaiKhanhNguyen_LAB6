import { describe, expect, it } from 'vitest'
import { demoTracker, matchSchema, normalizeMatches, reconcileTracker, summarizeTracker, trackerSchema, type Match } from './tracker-contracts.js'
const base = demoTracker(new Date('2026-12-23T00:00:00Z'))
const loss = base.matches[4]!
const state = (matches: Match[]) => ({ ...base, matches })
describe('HW3 tracker pure rules (demo fixtures, no football API)', () => {
  it.each([[0, 0], [1, 1], [5, 5]])('counts %i completed losses', (count, expected) => {
    const matches = Array.from({ length: count }, (_, i) => ({ ...loss, id: `match-${i}`, playedAt: new Date(Date.parse(loss.playedAt) + i * 1000).toISOString() }))
    expect(summarizeTracker(state(matches)).losingStreak).toBe(expected)
  })
  it.each([[1, 1], [2, 0]])('score %i:%i breaks losses', (goalsFor, goalsAgainst) => {
    const latest = { ...loss, id: 'break', playedAt: '2026-12-23T00:00:00Z', goalsFor, goalsAgainst }
    expect(summarizeTracker(state([loss, latest])).losingStreak).toBe(0)
  })
  it('ignores scheduled and live matches, even if their current score is a loss', () => {
    expect(summarizeTracker(state([loss, { ...loss, id: 'live', status: 'live', playedAt: '2026-12-23T00:00:00Z' }, base.matches[5]!])).losingStreak).toBe(1)
  })
  it('normalizes chronological order and counts each ID once using its newest revision', () => {
    const unordered = [...base.matches].reverse().concat(loss, { ...loss, goalsFor: 9, updatedAt: '2026-12-01T00:00:00Z' })
    expect(summarizeTracker(state(unordered)).losingStreak).toBe(3)
    expect(normalizeMatches(unordered)).toHaveLength(6)
  })
  it('has deterministic equal-time ordering regardless of arrival order', () => {
    const a = { ...loss, id: 'a' }; const b = { ...loss, id: 'b' }
    expect(normalizeMatches([a, b, a])).toEqual(normalizeMatches([b, a]))
  })
  it.each([[9, true, -1], [8, false, 0], [7, false, 1], [10, false, -2]])('derives rank %i and penultimate status', (position, penultimate, rankChange) => {
    const summary = summarizeTracker({ ...base, standing: { position, previousPosition: 8, totalTeams: 10 } })
    expect(summary.penultimate).toBe(penultimate); expect(summary.rankChange).toBe(rankChange)
  })
  it('keeps unknown previous rank unknown and validates impossible rank/scores', () => {
    expect(summarizeTracker({ ...base, standing: { ...base.standing, previousPosition: null } }).rankChange).toBeNull()
    expect(trackerSchema.safeParse({ ...base, standing: { ...base.standing, position: 11 } }).success).toBe(false)
    expect(matchSchema.safeParse({ ...loss, goalsFor: null }).success).toBe(false)
    expect(matchSchema.safeParse({ ...loss, goalsFor: -1 }).success).toBe(false)
  })
  it('merges reordered incremental events without losing matches or reverting standings', () => {
    const first = { ...loss, id: 'new-a', updatedAt: '2026-12-24T00:00:00Z' }
    const second = { ...loss, id: 'new-b', updatedAt: '2026-12-25T00:00:00Z' }
    const newer = { ...base, version: 3, matches: [second], standing: { ...base.standing, position: 8 } }
    const older = { ...base, version: 2, matches: [first] }
    const merged = reconcileTracker(reconcileTracker(base, newer), older)
    expect(merged.matches).toHaveLength(8); expect(merged.standing.position).toBe(8); expect(merged.version).toBe(3)
    expect(reconcileTracker(merged, newer)).toBe(merged)
    expect(reconcileTracker(merged, { ...older, matches: [{ ...first, goalsFor: 9, updatedAt: '2026-12-01T00:00:00Z' }] })).toBe(merged)
  })
})
