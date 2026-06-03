/** Strip to digits; require 7–15 digits for international phones. */
export function isValidPhone(phone) {
  if (!phone || typeof phone !== 'string') return false
  const digits = phone.replace(/\D/g, '')
  return digits.length >= 7 && digits.length <= 15
}

export function isValidEmail(email) {
  if (!email || typeof email !== 'string') return false
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}

/** Returns true if expiry is strictly after issue when both set. */
export function isExpiryAfterIssue(issue, expiry) {
  if (!issue || !expiry) return true
  return new Date(expiry) > new Date(issue)
}
