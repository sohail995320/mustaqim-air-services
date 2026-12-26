import { StrictMode, lazy, Suspense } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import '@fontsource-variable/manrope'
import '@fontsource-variable/noto-sans-arabic'
import { LanguageProvider } from './lib/language'
import './styles.css'
import App from './App'

const Portal = lazy(() => import('./platform/PortalApp'))
const isPortal = /^\/(portal|auth|packages)(\/|$)/.test(window.location.pathname)
const root = document.getElementById('root')!
const app = <StrictMode><LanguageProvider>{isPortal ? <Suspense fallback={<p role="status">Loading…</p>}><Portal /></Suspense> : <App />}</LanguageProvider></StrictMode>
if (root.hasChildNodes()) hydrateRoot(root, app)
else createRoot(root).render(app)
