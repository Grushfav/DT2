import { apiFetch } from '../../config/api'

export async function submitLead({
  name,
  phone,
  email,
  service,
  notes,
  packageCode,
  userId,
  formPayload,
}) {
  const response = await apiFetch('/api/leads', {
    method: 'POST',
    body: JSON.stringify({
      name,
      phone,
      email: email || null,
      service,
      notes: notes || null,
      packageCode: packageCode || null,
      userId: userId || null,
      formPayload: formPayload || null,
    }),
  })
  const data = await response.json().catch(() => ({}))
  return { ok: response.ok, data, status: response.status }
}
