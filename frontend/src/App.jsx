import { useEffect, useState } from 'react'

import SurveyPage from './pages/survey/SurveyPage'
import FormulariosPublicosPage from './pages/forms/PublicFormsPage'
import AdminShell from './pages/admin/AdminShell'
import { isAdminRoutePath } from './pages/admin/adminRoutes'
import { toAppPath } from './lib/basePath'

// Las vistas públicas pueden mostrarse dentro de un iframe. Si alguien
// incrusta el panel de administración en otro sitio (clickjacking), no se muestra.
function estaEnIframe() {
  try {
    return window.self !== window.top
  } catch {
    return true
  }
}

function App() {
  const [location, setLocation] = useState(() => ({
    pathname: window.location.pathname,
    hash: window.location.hash || '',
  }))
  const path = toAppPath(location.pathname).replace(/\/$/, '') || '/'

  useEffect(() => {
    const onLocationChange = () => setLocation({
      pathname: window.location.pathname,
      hash: window.location.hash || '',
    })
    window.addEventListener('popstate', onLocationChange)
    window.addEventListener('hashchange', onLocationChange)
    return () => {
      window.removeEventListener('popstate', onLocationChange)
      window.removeEventListener('hashchange', onLocationChange)
    }
  }, [])

  if (path === '/encuesta') {
    return <SurveyPage />
  }

  if (path === '/formularios') {
    return <FormulariosPublicosPage />
  }

  if (location.hash || !isAdminRoutePath(path)) {
    return (
      <main className="iframe-blocked-message">
        <p>La ruta solicitada no existe.</p>
      </main>
    )
  }

  if (estaEnIframe()) {
    return (
      <main className="iframe-blocked-message">
        <p>El panel de administración no se puede mostrar dentro de otra página.</p>
        <a href={window.location.href} target="_blank" rel="noopener noreferrer">
          Abrir en una pestaña nueva
        </a>
      </main>
    )
  }

  return <AdminShell />
}

export default App
