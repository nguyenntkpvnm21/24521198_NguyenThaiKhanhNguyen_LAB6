import { PrismaClient, Prisma } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { randomUUID } from 'node:crypto'
export interface VerifiedIdentity {
  uid: string
  username: string
}
export class GovernanceError extends Error {
  constructor(public code: 'FORBIDDEN' | 'IDEMPOTENCY_CONFLICT') {
    super(code)
  }
}
export function validateDatabaseUrl(value: string) {
  const url = new URL(value)
  if (
    !['postgresql:', 'postgres:'].includes(url.protocol) ||
    decodeURIComponent(url.pathname) !== '/lab6_bonus'
  )
    throw Error('BONUS_DATABASE_REQUIRED')
  return value
}
export function createGovernance(value: string) {
  const prisma = new PrismaClient({
    adapter: new PrismaPg({
      connectionString: validateDatabaseUrl(value),
      connectionTimeoutMillis: 5000,
      max: 4,
      idleTimeoutMillis: 10000,
    }),
  })
  return {
    async syncUser(identity: VerifiedIdentity) {
      const user = await prisma.user.upsert({
        where: { firebaseUid: identity.uid },
        create: { firebaseUid: identity.uid, displayName: identity.username },
        update: { displayName: identity.username },
      })
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: user.id, roleId: 'member' } },
        create: { userId: user.id, roleId: 'member' },
        update: {},
      })
    },
    async canReview(uid: string) {
      return Boolean(
        await prisma.userRole.findFirst({
          where: { roleId: 'moderator', user: { firebaseUid: uid } },
          select: { userId: true },
        }),
      )
    },
    async recordReview(
      identity: VerifiedIdentity,
      input: { targetId: string; action: 'reviewed' | 'request_context'; requestId: string },
    ) {
      const rows = await prisma.$queryRaw<
        {
          id: string
          target_id: string
          action: string
          request_id: string
          action_timestamp: Date
        }[]
      >(Prisma.sql`
    INSERT INTO moderation_audit(id,actor_id,request_id,target_id,action)
    SELECT ${randomUUID()}::uuid,u.id,${input.requestId}::uuid,${input.targetId},${input.action}
    FROM users u WHERE u.firebase_uid=${identity.uid} AND EXISTS (
      SELECT 1 FROM user_roles ur WHERE ur.user_id=u.id AND ur.role_id='moderator')
    ON CONFLICT(actor_id,request_id) DO NOTHING RETURNING id,target_id,action,request_id,action_timestamp`)
      if (rows[0]) return { id: rows[0].id, isNew: true }
      if (!(await this.canReview(identity.uid))) throw new GovernanceError('FORBIDDEN')
      const old = await prisma.moderationAudit.findFirst({
        where: { requestId: input.requestId, actor: { firebaseUid: identity.uid } },
      })
      if (!old || old.targetId !== input.targetId || old.action !== input.action)
        throw new GovernanceError('IDEMPOTENCY_CONFLICT')
      return { id: old.id, isNew: false }
    },
    async assignModerator(uid: string, grant: boolean) {
      const user = await prisma.user.findUniqueOrThrow({ where: { firebaseUid: uid } })
      if (grant)
        await prisma.userRole.upsert({
          where: { userId_roleId: { userId: user.id, roleId: 'moderator' } },
          create: { userId: user.id, roleId: 'moderator' },
          update: {},
        })
      else await prisma.userRole.deleteMany({ where: { userId: user.id, roleId: 'moderator' } })
    },
    async ready() {
      await prisma.$queryRaw`SELECT 1`
    },
    close: () => prisma.$disconnect(),
  }
}
