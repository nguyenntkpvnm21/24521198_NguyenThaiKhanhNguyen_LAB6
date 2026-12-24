import { runDemo } from '../server/tracker-demo.js'
try {
  console.log(JSON.stringify(await runDemo(process.argv.slice(2), true)))
} catch {
  console.error('BONUS_TRACKER_UPDATE_FAILED; details withheld.')
  process.exitCode = 1
}
