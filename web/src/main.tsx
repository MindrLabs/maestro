import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import './style.css'
import { App } from './App.tsx'
import { LOCALE } from './lib/i18n.ts'

document.documentElement.lang = LOCALE

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App sessionId={crypto.randomUUID()} />
  </StrictMode>,
)
