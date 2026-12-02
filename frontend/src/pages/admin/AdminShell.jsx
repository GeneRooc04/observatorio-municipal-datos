import { useEffect, useMemo, useState } from 'react'

import { apiRequest } from '../../lib/api'
import '../../styles/admin.css'
import appIcon from '../../assets/icon.png'

import LoginPage from './LoginPage'
import ForgotPasswordPage from './ForgotPasswordPage'
import ForcedPasswordChangePage from './ForcedPasswordChangePage'
import OrganizacionPage from './OrganizationPage'
import AdministratorsPage from './AdministratorsPage'
import FormulariosPage from './FormsPage'
import MiDepartamentoPage from './MyDepartmentPage'
import DashboardPage from './DashboardPage'
import ProfilePage from './ProfilePage'
import { DEFAULT_ROUTE, ROLE_NAV, ROUTES, adminRouteFromPath, setAdminRoute } from './adminRoutes'

function AdminShell() {
  const [route, setRoute] = useState(adminRouteFromPath())
  const [token, setToken] = useState('')
  const [user, setUser] = useState(null)
  const [booting, setBooting] = useState(false)

  useEffect(() => {
    const syncRoute = () => setRoute(adminRouteFromPath())
    window.addEventListener('popstate', syncRoute)
    return () => window.removeEventListener('popstate', syncRoute)
  }, [])

  useEffect(() => {
    if (!token) {
      setBooting(false)
      return
    }

    let cancelled = false

    async function loadProfile() {
      setBooting(true)

      try {
        const profile = await apiRequest('/api/perfil', { token })
        if (cancelled) {
          return
        }

        setUser(profile)
      } catch {
        if (cancelled) {
          return
        }

        setToken('')
        setUser(null)
        setAdminRoute(ROUTES.login)
      } finally {
        if (!cancelled) {
          setBooting(false)
        }
      }
    }

    loadProfile()

    return () => {
      cancelled = true
    }
  }, [token])

  useEffect(() => {
    if (token && user?.rol && (route === ROUTES.login || !ROLE_NAV[user.rol]?.includes(route))) {
      setAdminRoute(DEFAULT_ROUTE[user.rol] || ROUTES.profile)
    }
  }, [token, user?.rol, route])

  const navItems = useMemo(() => ROLE_NAV[user?.rol] || [], [user])

  async function authenticate(credentials) {
    return apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    })
  }

  function completeLogin(payload) {
    setToken(payload.token)
    setUser(payload.usuario)
    setAdminRoute(DEFAULT_ROUTE[payload.usuario.rol] || ROUTES.profile)
  }

  function refreshSession(payload) {
    const { token: newToken, ...usuario } = payload
    if (newToken) {
      setToken(newToken)
    }
    setUser(usuario)
  }

  function handleLogout() {
    setToken('')
    setUser(null)
    setAdminRoute(ROUTES.login)
  }

  if (booting) {
    return (
      <div className="admin-loading-shell">
        <div className="admin-loading-card">Verificando sesión...</div>
      </div>
    )
  }

  if (!token) {
    if (route === ROUTES.forgotPassword) {
      return <ForgotPasswordPage onBackToLogin={() => setAdminRoute(ROUTES.login)} />
    }

    return (
      <LoginPage
        onLogin={authenticate}
        onLoginSuccess={completeLogin}
        onForgotPassword={() => setAdminRoute(ROUTES.forgotPassword)}
      />
    )
  }

  if (user?.debe_cambiar_contrasena) {
    return (
      <ForcedPasswordChangePage token={token} onPasswordChanged={completeLogin} onLogout={handleLogout} />
    )
  }

  const activeRoute = ROLE_NAV[user?.rol]?.includes(route)
    ? route
    : DEFAULT_ROUTE[user?.rol] || ROUTES.profile

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div className="admin-topbar-brand">
          <img src={appIcon} alt="" className="admin-topbar-badge" aria-hidden="true" />
          <div>
            <p className="admin-topbar-org">Municipalidad de Palmares</p>
            <p className="admin-topbar-app">Observatorio Municipal de Datos</p>
          </div>
        </div>

        <button
          type="button"
          className="admin-topbar-avatar"
          onClick={() => setAdminRoute(ROUTES.profile)}
          aria-label={`Ir a mi perfil (${user?.nombre || ''})`}
        >
          <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="10" cy="7" r="3.2" />
            <path d="M3.5 17c1.2-3.2 4-4.8 6.5-4.8s5.3 1.6 6.5 4.8" />
          </svg>
        </button>
      </header>

      <div className="admin-layout">
        <aside className="admin-sidebar">
          <nav className="admin-nav">
            {navItems.map((item) => (
              <button
                key={item}
                type="button"
                className={`admin-nav-button ${activeRoute === item ? 'is-active' : ''}`}
                onClick={() => setAdminRoute(item)}
              >
                {item === ROUTES.dashboard && 'Panel de control'}
                {item === ROUTES.organizacion && 'Organización'}
                {item === ROUTES.administrators && 'Administradores'}
                {item === ROUTES.formularios && 'Mis formularios'}
                {item === ROUTES.miDepartamento && 'Mi departamento'}
                {item === ROUTES.profile && 'Perfil'}
              </button>
            ))}
          </nav>
        </aside>

        <main className="admin-main">
          {activeRoute === ROUTES.dashboard && <DashboardPage token={token} />}
          {activeRoute === ROUTES.organizacion && <OrganizacionPage token={token} />}
          {activeRoute === ROUTES.administrators && (
            <AdministratorsPage token={token} />
          )}
          {activeRoute === ROUTES.formularios && <FormulariosPage token={token} />}
          {activeRoute === ROUTES.miDepartamento && <MiDepartamentoPage token={token} user={user} />}
          {activeRoute === ROUTES.profile && (
            <ProfilePage token={token} user={user} onRefreshUser={refreshSession} onLogout={handleLogout} />
          )}
        </main>
      </div>
    </div>
  )
}

export default AdminShell
