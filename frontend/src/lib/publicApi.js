import { API_BASE_URL } from './api'

async function publicRequest(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, options)
  const payload = await response.json().catch(() => ({}))

  if (!response.ok) {
    const error = new Error(payload.message || 'No se pudo completar la solicitud')
    error.status = response.status
    throw error
  }

  return payload
}

export { publicRequest }
