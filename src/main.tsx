import { AppErrorBoundary, reactErrorHandler } from './lib/monitoring'
import { startVitals } from './lib/vitals'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

startVitals()
createRoot(document.getElementById('root')!, {
  onUncaughtError: reactErrorHandler(), onRecoverableError: reactErrorHandler(),
}).render(
  <StrictMode>
    <AppErrorBoundary fallback={<p role="alert">Không thể hiển thị trang. Vui lòng tải lại.</p>}>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
)
