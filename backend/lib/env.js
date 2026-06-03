/**
 * Environment helpers and production startup validation.
 */

const WEAK_JWT_HINTS = [
  'your-secret-key-change-in-production',
  'change-me-to-a-long-random-string',
  'bt2-horizon-jwt-secret',
]

function isProduction() {
  return process.env.NODE_ENV === 'production'
}

function isDev() {
  return !isProduction()
}

function getJwtSecret() {
  const secret = process.env.JWT_SECRET
  if (!secret) {
    if (isProduction()) {
      throw new Error('JWT_SECRET is required when NODE_ENV=production')
    }
    return 'dev-only-jwt-secret-not-for-production'
  }
  if (isProduction() && WEAK_JWT_HINTS.some((hint) => secret.includes(hint))) {
    throw new Error('JWT_SECRET must be a strong unique value in production')
  }
  return secret
}

/** Legacy x-admin-key — disabled in production; JWT admin only. */
function getAdminKey() {
  if (isProduction()) return null
  return process.env.ADMIN_KEY || 'secret-admin-key'
}

function getAllowedOrigins() {
  if (process.env.CORS_ORIGINS) {
    return process.env.CORS_ORIGINS.split(',')
      .map((s) => s.trim().replace(/\/$/, ''))
      .filter(Boolean)
  }
  const frontend = process.env.FRONTEND_URL?.trim().replace(/\/$/, '')
  if (frontend) return [frontend]
  if (isProduction()) return []
  return [
    'http://localhost:5173',
    'http://localhost:5174',
    'http://localhost:4000',
  ]
}

function corsOriginChecker(allowedOrigins) {
  return (origin, callback) => {
    if (!origin) return callback(null, true)
    if (allowedOrigins.length === 0 && isProduction()) {
      return callback(new Error('CORS: set FRONTEND_URL or CORS_ORIGINS in production'))
    }
    if (allowedOrigins.includes(origin.replace(/\/$/, ''))) {
      return callback(null, true)
    }
    if (isDev()) return callback(null, true)
    return callback(new Error(`CORS blocked origin: ${origin}`))
  }
}

function resolveAdminAccess(req, verifyToken) {
  const token = req.header('Authorization')?.replace('Bearer ', '')
  if (token) {
    const decoded = verifyToken(token)
    if (decoded?.role === 'admin') {
      return { isAdmin: true, user: decoded }
    }
    if (decoded) return { isAdmin: false, user: decoded }
  }

  const legacyKey = getAdminKey()
  const headerKey = req.header('x-admin-key')?.trim()
  if (legacyKey && headerKey && headerKey === legacyKey) {
    return { isAdmin: true, user: { id: null, role: 'admin', isAdmin: true } }
  }

  return { isAdmin: false, user: null }
}

function validateProductionConfig() {
  if (!isProduction()) return
  getJwtSecret()
  const origins = getAllowedOrigins()
  if (origins.length === 0) {
    console.warn(
      'Warning: FRONTEND_URL / CORS_ORIGINS not set — browser clients on another origin may be blocked.'
    )
  }
}

module.exports = {
  isProduction,
  isDev,
  getJwtSecret,
  getAdminKey,
  getAllowedOrigins,
  corsOriginChecker,
  resolveAdminAccess,
  validateProductionConfig,
}
