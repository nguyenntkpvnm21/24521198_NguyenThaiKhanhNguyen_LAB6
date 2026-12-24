import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { createGovernance, validateDatabaseUrl } from './governance.js'
async function main() {
  const raw = process.env.BONUS_DATABASE_URL
  if (process.env.BONUS_ACCEPTANCE !== '1' || !raw) throw Error('LOCAL_FIXTURE_OPT_IN_REQUIRED')
  const url = new URL(validateDatabaseUrl(raw))
  if (!['127.0.0.1', 'localhost'].includes(url.hostname))
    throw Error('LOCAL_EPHEMERAL_DATABASE_REQUIRED')
  const prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: raw, connectionTimeoutMillis: 4000, max: 2 }),
    }),
    store = createGovernance(raw)
  const checks: Record<string, boolean> = {}
  try {
    const [database] = await prisma.$queryRaw<
      { current_database: string }[]
    >`SELECT current_database()`
    assert.equal(database.current_database, 'lab6_bonus')
    const uid = 'bonus-fixture-' + randomUUID(),
      identity = { uid, username: 'Bonus SQL fixture' },
      input = { targetId: 'a'.repeat(24), action: 'reviewed' as const, requestId: randomUUID() }
    await store.syncUser(identity)
    assert.equal(await store.canReview(uid), false)
    await assert.rejects(() => store.recordReview(identity, input))
    checks.memberCannotReview = true
    await store.assignModerator(uid, true)
    assert.equal(await store.canReview(uid), true)
    const first = await store.recordReview(identity, input),
      replay = await store.recordReview(identity, input)
    assert(first.isNew)
    assert.equal(replay.isNew, false)
    assert.equal(first.id, replay.id)
    checks.exactReplay = true
    await assert.rejects(() =>
      store.recordReview(identity, { ...input, action: 'request_context' }),
    )
    checks.conflictRejected = true
    assert.equal(await prisma.moderationAudit.count(), 1)
    await assert.rejects(() =>
      prisma.moderationAudit.update({
        where: { id: first.id },
        data: { action: 'request_context' },
      }),
    )
    checks.updateRejected = true
    await assert.rejects(() => prisma.moderationAudit.delete({ where: { id: first.id } }))
    checks.deleteRejected = true
    await assert.rejects(() => prisma.$executeRaw`TRUNCATE TABLE moderation_audit`)
    checks.truncateRejected = true
    assert.equal(await prisma.moderationAudit.count(), 1)
    checks.ledgerPreserved = true
    await assert.rejects(() =>
      prisma.userRole.create({ data: { userId: randomUUID(), roleId: 'moderator' } }),
    )
    checks.foreignKeyEnforced = true
    await store.assignModerator(uid, false)
    assert.equal(await store.canReview(uid), false)
    checks.revocationEffective = true
    console.log(
      JSON.stringify({
        result: 'PASS',
        engine:
          'real PostgreSQL SQL + Prisma 7.10.1 driver adapter; fixture identities, not Firebase auth',
        checks,
      }),
    )
  } finally {
    await store.close()
    await prisma.$disconnect()
  }
}
void main().catch(() => {
  console.error('BONUS_POSTGRES_ACCEPTANCE_FAILED; connection/SQL/provider details withheld.')
  process.exitCode = 1
})
