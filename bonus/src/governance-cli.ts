import { createGovernance } from './governance.js'
async function main() {
  const [command, uid] = process.argv.slice(2)
  if (!['grant', 'revoke'].includes(command) || !uid || !process.env.BONUS_DATABASE_URL)
    throw Error('CONFIGURATION_REQUIRED')
  const store = createGovernance(process.env.BONUS_DATABASE_URL)
  try {
    await store.assignModerator(uid, command === 'grant')
    console.log(JSON.stringify({ command, applied: true, identity: 'redacted' }))
  } finally {
    await store.close()
  }
}
void main().catch(() => {
  console.error('BONUS_GOVERNANCE_UNAVAILABLE; configuration/details withheld.')
  process.exitCode = 1
})
