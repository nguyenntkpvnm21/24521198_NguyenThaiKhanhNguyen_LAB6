import { execFileSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
try {
  if (process.env.CI !== 'true') throw Error('CI_FIXTURE_ONLY')
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..'),
    url = new URL('postgresql://127.0.0.1:5432/lab6_bonus')
  url.username = 'bonus_fixture'
  const env = { ...process.env, BONUS_DATABASE_URL: url.href, BONUS_ACCEPTANCE: '1' }
  execFileSync(
    process.execPath,
    [resolve(root, 'bonus/node_modules/prisma/build/index.js'), 'migrate', 'deploy'],
    { cwd: resolve(root, 'bonus'), env, stdio: 'pipe', timeout: 40000 },
  )
  const output = execFileSync(
    process.execPath,
    [resolve(root, 'bonus/dist/postgres-acceptance.js')],
    { env, stdio: 'pipe', encoding: 'utf8', timeout: 40000 },
  )
  const result = JSON.parse(output)
  if (result.result !== 'PASS') throw Error('SQL_ACCEPTANCE_FAILED')
  console.log(JSON.stringify(result))
} catch {
  console.error('BONUS_CI_POSTGRES_FAILED; private connection details withheld.')
  process.exitCode = 1
}
