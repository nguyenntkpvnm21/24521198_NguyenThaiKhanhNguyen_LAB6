import EmbeddedPostgres from 'embedded-postgres'
import { mkdir, readFile, writeFile, appendFile, access } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomBytes } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { z } from 'zod'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
async function main() {
  const privateDir = resolve(root, 'qa/.runtime/bonus-local-pg')
  await mkdir(privateDir, { recursive: true })
  const ownerPath = resolve(privateDir, 'owner.json')
  let password: string
  try {
    password = z
      .object({ password: z.string().regex(/^[a-f0-9]{48}$/) })
      .parse(JSON.parse(await readFile(ownerPath, 'utf8'))).password
  } catch (error) {
    if (!(error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT'))
      throw Error('LOCAL_OWNER_METADATA_INVALID', { cause: error })
    password = randomBytes(24).toString('hex')
    await writeFile(ownerPath, JSON.stringify({ password }) + '\n', { flag: 'wx', mode: 0o600 })
  }
  const url = new URL('postgresql://127.0.0.1:5546/lab6_bonus')
  url.username = 'bonus_local'
  url.password = password
  const envPath = resolve(root, '.env.bonus.local')
  let existing = ''
  try {
    existing = await readFile(envPath, 'utf8')
  } catch {
    /* Missing private config is created below. */
  }
  const configured = existing.match(/^BONUS_DATABASE_URL=(.*)$/m)?.[1]?.trim()
  if (configured && configured !== url.href)
    throw Error('EXISTING_DATABASE_CONFIGURATION_PRESERVED')
  if (!configured)
    await appendFile(
      envPath,
      '\n# Local Bonus PostgreSQL only; never commit this file.\nBONUS_DATABASE_URL=' +
        url.href +
        '\nBONUS_ENABLE_GOVERNANCE=true\n',
      { mode: 0o600 },
    )
  const pg = new EmbeddedPostgres({
    databaseDir: resolve(privateDir, 'data'),
    user: 'bonus_local',
    password,
    port: 5546,
    persistent: true,
    createPostgresUser: false,
    onLog: () => {},
    onError: () => {},
    postgresFlags: ['-h', '127.0.0.1'],
    initdbFlags: ['--no-locale', '--encoding=UTF8'],
  })
  try {
    await access(resolve(privateDir, 'data/PG_VERSION'))
  } catch {
    await pg.initialise()
  }
  await pg.start()
  let closing = false
  const stop = async () => {
    if (closing) return
    closing = true
    await pg.stop()
  }
  for (const event of ['SIGTERM', 'SIGINT'] as const)
    process.once(event, () => {
      void stop().finally(() => process.exit(0))
    })
  try {
    const client = pg.getPgClient('postgres', '127.0.0.1')
    await client.connect()
    try {
      const found = await client.query('SELECT 1 FROM pg_database WHERE datname=$1', ['lab6_bonus'])
      if (!found.rowCount) await pg.createDatabase('lab6_bonus')
    } finally {
      await client.end()
    }
    execFileSync(
      process.execPath,
      [resolve(root, 'bonus/node_modules/prisma/build/index.js'), 'migrate', 'deploy'],
      {
        cwd: resolve(root, 'bonus'),
        env: { ...process.env, BONUS_DATABASE_URL: url.href },
        stdio: 'pipe',
        timeout: 40000,
      },
    )
    console.log(
      'Bonus PostgreSQL ready on loopback port 5546; private configuration saved in ignored .env.bonus.local. No credential values logged.',
    )
  } catch {
    await stop()
    throw Error('LOCAL_DATABASE_SETUP_FAILED')
  }
}
void main().catch(() => {
  console.error(
    'BONUS_LOCAL_POSTGRES_UNAVAILABLE; existing configuration preserved, details withheld.',
  )
  process.exitCode = 1
})
