// Carpeta donde se publica el sistema (BASE_PATH en el .env), sin barra final.
// Vacía cuando el sistema está en la raíz del dominio, como en desarrollo.
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '')

// "/observatorio/encuesta" -> "/encuesta"
function toAppPath(pathname) {
  if (BASE && (pathname === BASE || pathname.startsWith(`${BASE}/`))) {
    return pathname.slice(BASE.length) || '/'
  }
  return pathname
}

// "/panel" -> "/observatorio/panel"
function toUrl(appPath) {
  return `${BASE}${appPath}`
}

export { toAppPath, toUrl }
