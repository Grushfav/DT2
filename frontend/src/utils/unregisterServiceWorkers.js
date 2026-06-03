/**
 * Remove stale Workbox/PWA service workers that intercept /api/* fetches.
 */
export async function unregisterStaleServiceWorkers() {
  if (!('serviceWorker' in navigator)) return

  try {
    const registrations = await navigator.serviceWorker.getRegistrations()
    await Promise.all(registrations.map((registration) => registration.unregister()))
  } catch (err) {
    console.warn('Could not unregister service workers:', err)
  }
}
