# Lab 6

- Stack: Vite, React 19/createRoot, TypeScript strict, plain CSS, Firebase Modular Auth, Zod, Pusher Channels; lint with Oxlint.
- Current scope: Ex 0.1, Ex 0.2 and Sprint 1 evidence feed only. No Homework, other Exercises/Sprints, backend, cloud uploads, server post persistence, profiles, comments or routing.
- Keep this project and its Git repository independent from Lab 5. Do not modify Lab 5 or its services.
- Install: npm ci. Dev: npm run dev (127.0.0.1:5176, strict port).
- Required checks: npm run typecheck, npm run lint, npm test, npm run build. Browser: npm run test:browser; real services only with LAB6_LIVE_SERVICES=1.
- Never commit secrets/credentials or private environment files. VITE_* is public. Track only placeholder .env.example; never expose backend/admin/storage secrets.
- Auth/realtime effects must have stable dependencies and full cleanup; validate external data with Zod. Use native FormData and dialog.
- Demo content must stay explicitly labeled. Local Like/Verify and draft validation must not claim server persistence or upload.
- No extra reports, screenshots, sample tests, or features outside the requested scope. Keep regression tests meaningful. Do not push unless requested.
