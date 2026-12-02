const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000'

function authHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
  }
}

async function apiRequest(path, { token, ...options } = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? authHeaders(token) : {}),
      ...(options.headers || {}),
    },
  })

  const isJson = response.headers.get('content-type')?.includes('application/json')
  const payload = isJson ? await response.json().catch(() => ({})) : null

  if (!response.ok) {
    throw new Error(payload?.message || 'La solicitud no pudo completarse')
  }

  return payload
}

export { API_BASE_URL, apiRequest, authHeaders }
