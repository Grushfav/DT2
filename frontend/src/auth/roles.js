/** Role names — must match Postgres users.role CHECK constraint */
export const ROLES = {
  USER: 'user',
  ADMIN: 'admin',
}

export function hasRole(user, role) {
  return Boolean(user?.role && user.role === role)
}

export function canAccessAdmin(user) {
  return hasRole(user, ROLES.ADMIN)
}
