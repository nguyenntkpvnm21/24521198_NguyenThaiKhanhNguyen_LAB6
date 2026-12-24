import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: { host: '127.0.0.1', port: 5176, strictPort: true, proxy: { '/api': process.env.LAB6_API_PROXY === 'http://127.0.0.1:3010' ? process.env.LAB6_API_PROXY : 'http://127.0.0.1:3006' } },
})
