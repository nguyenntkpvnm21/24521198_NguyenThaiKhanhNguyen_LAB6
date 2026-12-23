import { runDemo } from '../server/tracker-demo.js'
try { console.log(JSON.stringify(await runDemo(process.argv.slice(2)))) }
catch { console.error('Lab 6 demo operation failed; check required MongoDB/Pusher configuration or command. Provider details are redacted.'); process.exitCode = 1 }
