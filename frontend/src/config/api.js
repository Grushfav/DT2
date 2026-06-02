export const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:4000'

export function getAuthToken() {
  return localStorage.getItem('auth_token')
}

export function authHeaders(extra = {}) {
  const headers = { ...extra }
  const token = getAuthToken()
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}

export function apiUrl(path) {
  const base = API_BASE.replace(/\/$/, '')
  const p = path.startsWith('/') ? path : `/${path}`
  return `${base}${p}`
}

export async function apiFetch(path, options = {}) {
  const headers = {
    ...authHeaders(),
    ...(options.headers || {}),
  }
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json'
  }
  return fetch(apiUrl(path), { ...options, headers })
}
