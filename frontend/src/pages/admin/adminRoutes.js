import { toAppPath, toUrl } from '../../lib/basePath'

const ROUTES = {
  login: 'login',
  forgotPassword: 'recuperar-contrasena',
  dashboard: 'panel',
  organizacion: 'organizacion',
  administrators: 'administradores',
  // "/formularios" es la página pública; la de los funcionarios es "/mis-formularios".
  formularios: 'mis-formularios',
  miDepartamento: 'mi-departamento',
  profile: 'perfil',
}

const ALLOWED_ROUTES = new Set(Object.values(ROUTES))

const ROLE_NAV = {
  superadmin: [
    ROUTES.dashboard,
    ROUTES.organizacion,
    ROUTES.administrators,
    ROUTES.formularios,
    ROUTES.profile,
  ],
  admin: [ROUTES.dashboard, ROUTES.formularios, ROUTES.miDepartamento, ROUTES.profile],
}

const DEFAULT_ROUTE = {
  superadmin: ROUTES.dashboard,
  admin: ROUTES.dashboard,
}

// Primer tramo de la ruta: "/panel/x" -> "panel"
function topLevel(path) {
  return path.replace(/^\/+/, '').split('/')[0]
}

function adminRouteFromPath() {
  const route = topLevel(toAppPath(window.location.pathname || ''))
  return ALLOWED_ROUTES.has(route) ? route : ROUTES.login
}

// La raíz y las pantallas del panel (/login, /panel, /perfil...).
function isAdminRoutePath(path) {
  return path === '/' || ALLOWED_ROUTES.has(topLevel(path))
}

function setAdminRoute(route) {
  window.history.pushState({}, '', toUrl(`/${route}`))
  window.dispatchEvent(new PopStateEvent('popstate'))
}

export { DEFAULT_ROUTE, ROLE_NAV, ROUTES, adminRouteFromPath, isAdminRoutePath, setAdminRoute }
