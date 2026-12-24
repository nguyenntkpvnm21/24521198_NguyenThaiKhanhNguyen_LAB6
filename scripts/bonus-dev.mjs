import { spawn } from 'node:child_process'
const api = spawn(
  process.execPath,
  [
    '--env-file-if-exists=.env.server.local',
    '--env-file-if-exists=.env.bonus.local',
    '--import',
    'tsx',
    'server/index.ts',
  ],
  {
    env: {
      ...process.env,
      PORT: '3010',
      API_PORT: '3010',
      CLIENT_ORIGIN: 'http://127.0.0.1:5180',
      BONUS_DATA_NAMESPACE: 'bonus',
      BONUS_ENABLE_GOVERNANCE: 'true',
      BONUS_ENABLE_CHANGE_STREAMS: 'true',
    },
    stdio: 'inherit',
    windowsHide: true,
  },
)
const publicEnv = Object.fromEntries(
  Object.entries(process.env).filter(
    ([name]) =>
      /^(PATH|Path|SystemRoot|SYSTEMROOT|WINDIR|TEMP|TMP|USERPROFILE|APPDATA|LOCALAPPDATA|HOME|LANG|NODE_ENV|CI)$/.test(
        name,
      ) || name.startsWith('VITE_'),
  ),
)
let web
async function startWeb() {
  for (let attempt = 0; attempt < 120; attempt++) {
    try {
      const response = await fetch('http://127.0.0.1:3010/api/v2/health', {
        signal: AbortSignal.timeout(2000),
      })
      const health = await response.json()
      if (response.ok && health.status === 'ready') break
      if (attempt === 119) throw Error('TIMEOUT')
    } catch {
      if (attempt === 119) throw Error('API_NOT_READY')
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  if (stopping) return
  web = spawn(
    process.execPath,
    ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '5180', '--strictPort'],
    {
      env: {
        ...publicEnv,
        LAB6_API_PROXY: 'http://127.0.0.1:3010',
        VITE_PUSHER_CHANNEL: 'lab6-bonus-evidence',
        VITE_PUSHER_EVENT: 'post-created',
        VITE_BONUS_MODE: '1',
      },
      stdio: 'inherit',
      windowsHide: true,
    },
  )
  web.once('error', () => {
    console.error('BONUS_WEB_START_FAILED; details withheld.')
    stop()
    process.exitCode = 1
  })
  web.once('exit', (code) => {
    if (code) {
      process.exitCode = code
      stop()
    }
  })
}
let stopping = false
const stop = () => {
  if (stopping) return
  stopping = true
  api.kill()
  web?.kill()
}
for (const event of ['SIGTERM', 'SIGINT']) process.once(event, stop)
for (const child of [api]) {
  child.once('error', () => {
    console.error('BONUS_DEV_START_FAILED; no raw child error forwarded.')
    stop()
    process.exitCode = 1
  })
  child.once('exit', (code) => {
    if (code) {
      process.exitCode = code
      stop()
    }
  })
}

void startWeb().catch(() => {
  console.error('BONUS_API_READINESS_BLOCKED; check required variable names via local health.')
  stop()
  process.exitCode = 1
})
