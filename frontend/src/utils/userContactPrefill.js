/** Name, phone, and email from the logged-in user profile. */
export function getUserContactPrefill(user) {
  if (!user) return { name: '', phone: '', email: '' }
  const name =
    `${user.first_name || ''} ${user.last_name || ''}`.trim() ||
    user.name ||
    user.email ||
    ''
  return {
    name,
    phone: user.phone || '',
    email: user.email || '',
  }
}
