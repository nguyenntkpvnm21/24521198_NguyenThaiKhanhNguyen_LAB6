// Dedicated, credential-free web fixture + read-only MCP for an opt-in remote review.
// The public HTTPS tunnel exposes only the MCP listener, never the application API.
import { execFileSync } from 'node:child_process'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createApi } from '../dist-server/app.js'
import { HttpError } from '../dist-server/contracts.js'
import { listenReadonly, verifyRepositoryHead } from '../mcp/dist/http.js'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
let web,
  mcp,
  stopping = false
async function close() {
  if (stopping) return
  stopping = true
  await mcp?.close()
  if (web) await new Promise((resolve) => web.close(resolve))
}
async function main() {
  const token = process.env.BONUS_MCP_TOKEN,
    origin = process.env.BONUS_MCP_ORIGIN,
    sha = process.env.BONUS_REVIEW_HEAD_SHA
  if (!token || token.length < 24 || !origin || !sha)
    throw Error('REVIEW_PREVIEW_CONFIGURATION_REQUIRED')
  const publicOrigin = new URL(origin)
  if (publicOrigin.protocol !== 'https:' || publicOrigin.origin !== origin)
    throw Error('PUBLIC_HTTPS_ORIGIN_REQUIRED')
  if (!verifyRepositoryHead(root, sha))
    throw Error('CLEAN_EXACT_REVIEW_HEAD_REQUIRED')
  const directory = resolve(root, 'qa/.runtime/bonus-review-dist')
  const safeEnv = Object.fromEntries(
    Object.entries(process.env).filter(([name]) =>
      /^(PATH|Path|SystemRoot|SYSTEMROOT|WINDIR|TEMP|TMP|USERPROFILE|APPDATA|LOCALAPPDATA|HOME|LANG|CI)$/.test(
        name,
      ),
    ),
  )
  // Do not pass model, GitHub, DB or signing credentials to the Vite child.
  execFileSync(
    process.execPath,
    [
      resolve(root, 'node_modules/vite/bin/vite.js'),
      'build',
      '--mode',
      'ci',
      '--outDir',
      directory,
    ],
    {
      cwd: root,
      env: {
        ...safeEnv,
        VITE_FIREBASE_API_KEY: '',
        VITE_FIREBASE_AUTH_DOMAIN: '',
        VITE_FIREBASE_PROJECT_ID: '',
        VITE_FIREBASE_APP_ID: '',
        VITE_PUSHER_KEY: '',
        VITE_PUSHER_CLUSTER: '',
        VITE_SENTRY_DSN: '',
      },
      stdio: 'pipe',
      timeout: 60000,
    },
  )
  const unavailable = () => {
    throw new HttpError(
      401,
      'Read-only review fixture has no authenticated mutations.',
      'UNAUTHORIZED',
    )
  }
  const auditOrigin = 'http://127.0.0.1:3097'
  const app = createApi({
    repository: {
      saveIntent: unavailable,
      getIntent: unavailable,
      findPost: unavailable,
      savePost: unavailable,
      listPosts: async () => [],
      tracker: { read: async () => null },
    },
    media: { sign: unavailable, verify: unavailable },
    verifyToken: unavailable,
    publish: unavailable,
    missing: [],
    production: true,
    clientOrigin: auditOrigin,
    staticDirectory: directory,
  })
  web = app.listen(3097, '127.0.0.1')
  await new Promise((resolve, reject) => {
    web.once('listening', resolve)
    web.once('error', reject)
  })
  mcp = await listenReadonly(
    {
      root,
      origin,
      token,
      auditOrigin,
      sourceSha: sha,
      sourceVerified: true,
      verifySource: () => verifyRepositoryHead(root, sha),
      hostnames: ['127.0.0.1', 'localhost', publicOrigin.hostname],
    },
    3096,
  )
  console.log(
    JSON.stringify({
      status: 'ready',
      sourceSha: sha,
      readOnly: true,
      webPort: 3097,
      mcpPort: 3096,
      providerResponses: 'fixtures; no production service access',
      sourceRecheckedPerRequest: true,
    }),
  )
  for (const event of ['SIGINT', 'SIGTERM'])
    process.once(event, () => {
      void close()
        .then(() => process.exit(0))
        .catch(() => process.exit(1))
    })
}
void main().catch(async () => {
  console.error(
    'BONUS_REVIEW_PREVIEW_BLOCKED; check required names/source/owned ports; details withheld.',
  )
  await close()
  process.exitCode = 1
})
