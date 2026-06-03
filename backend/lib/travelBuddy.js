/**
 * Travel Buddy helpers — participant counts, calendar merge, approvals.
 */

/** Postgres BIGINT often arrives as string — compare IDs safely. */
function sameId(a, b) {
  if (a == null || b == null) return false
  return String(a) === String(b)
}

function parseRequestData(data) {
  if (!data) return {}
  if (typeof data === 'string') {
    try {
      return JSON.parse(data)
    } catch {
      return {}
    }
  }
  return data
}

function participantStatus(p) {
  const s = p?.status
  if (!s || s === 'pending') return 'pending'
  return s
}

/** Normalize API/DB dates to YYYY-MM-DD (Postgres DATE often arrives as Date object). */
function normalizeDateKey(value) {
  if (value == null || value === '') return null
  if (value instanceof Date) {
    const y = value.getUTCFullYear()
    const m = String(value.getUTCMonth() + 1).padStart(2, '0')
    const d = String(value.getUTCDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }
  const s = String(value)
  const iso = s.match(/(\d{4}-\d{2}-\d{2})/)
  return iso ? iso[1] : s.slice(0, 10)
}

function parseDateOnly(str) {
  const key = normalizeDateKey(str)
  if (!key) return null
  const d = new Date(`${key}T12:00:00`)
  return Number.isNaN(d.getTime()) ? null : d
}

function formatDateOnly(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Each calendar day from start through end (inclusive). */
function eachDayInRange(startDate, endDate) {
  const start = parseDateOnly(startDate)
  const end = parseDateOnly(endDate) || start
  if (!start) return []
  const days = []
  const cur = new Date(start)
  const last = new Date(end)
  while (cur <= last) {
    days.push(formatDateOnly(cur))
    cur.setDate(cur.getDate() + 1)
  }
  return days
}

function countParticipantsForTrip(participants, tripId, status) {
  return participants.filter((p) => {
    if (!sameId(p.trip_id, tripId)) return false
    if (!status) return true
    if (status === 'pending') {
      return participantStatus(p) === 'pending'
    }
    return participantStatus(p) === status
  }).length
}

function enrichTrip(trip, participants) {
  const confirmed = countParticipantsForTrip(participants, trip.id, 'confirmed')
  const pending = countParticipantsForTrip(participants, trip.id, 'pending')
  return {
    ...trip,
    current_participants: confirmed,
    confirmed_participants: confirmed,
    pending_participants: pending,
  }
}

async function recalculateTripParticipants(db, tripId) {
  const trip = await db.get('travel_trips', tripId)
  if (!trip) return null

  const allParticipants = await db.all('trip_participants')
  const confirmed = allParticipants.filter(
    (p) => sameId(p.trip_id, tripId) && participantStatus(p) === 'confirmed'
  ).length

  const max = Number(trip.max_participants) || 10
  let status = trip.status
  if (status !== 'cancelled' && status !== 'completed') {
    status = confirmed >= max ? 'full' : 'open'
  }

  return db.update('travel_trips', tripId, {
    current_participants: confirmed,
    status,
  })
}

/** Virtual calendar entries for open/full trips (each day from start through end). */
function buildTripCalendarDeals(trips) {
  const deals = []
  for (const trip of trips) {
    if (!['open', 'full'].includes(trip.status)) continue
    const start = normalizeDateKey(trip.start_date)
    const end = normalizeDateKey(trip.end_date) || start
    if (!start) continue
    const days = eachDayInRange(start, end)
    for (const deal_date of days) {
      deals.push({
        id: `trip-${trip.id}-${deal_date}`,
        deal_date,
        deal_type: 'travel_buddy',
        title: trip.title,
        description: `${trip.destination}, ${trip.country} · Travel Buddy`,
        discount_percent: null,
        active: true,
        trip_id: trip.id,
        source: 'travel_trip',
      })
    }
  }
  return deals
}

/** Expand stored calendar deals onto every day from deal_date through deal_end_date. */
function expandCalendarDealsToDays(deals) {
  const expanded = []
  for (const deal of deals) {
    const start = normalizeDateKey(deal.deal_date)
    const end = normalizeDateKey(deal.deal_end_date) || start
    if (!start) continue
    const days = eachDayInRange(start, end)
    for (const deal_date of days) {
      expanded.push({
        ...deal,
        id: days.length > 1 ? `${deal.id}-${deal_date}` : deal.id,
        deal_date,
      })
    }
  }
  return expanded
}

/** Merge deals per day; travel_buddy fills empty days or stacks alongside manual deals. */
function mergeCalendarDeals(manualDeals, tripDeals) {
  const byDate = {}

  const addDeal = (deal) => {
    const key = normalizeDateKey(deal.deal_date)
    if (!key) return
    const normalized = { ...deal, deal_date: key }
    if (!byDate[key]) {
      byDate[key] = [normalized]
      return
    }
    const list = byDate[key]
    const exists = list.some(
      (d) => d.deal_type === normalized.deal_type && d.id === normalized.id
    )
    if (!exists) list.push(normalized)
  }

  for (const d of manualDeals) {
    if (d.active !== false) addDeal(d)
  }
  for (const v of tripDeals) {
    addDeal(v)
  }

  const flat = []
  for (const [date, list] of Object.entries(byDate)) {
    for (const deal of list) {
      flat.push({ ...deal, deal_date: date })
    }
  }
  return flat.sort((a, b) => String(a.deal_date).localeCompare(String(b.deal_date)))
}

/** Pick primary deal for cell styling; prefer travel_buddy when present. */
function primaryDealForDay(deals) {
  if (!deals?.length) return null
  return deals.find((d) => d.deal_type === 'travel_buddy') || deals[0]
}

async function approveParticipant(db, participantId) {
  const participant = await db.get('trip_participants', participantId)
  if (!participant) {
    const err = new Error('Participant not found')
    err.status = 404
    throw err
  }
  const status = participantStatus(participant)
  if (status === 'confirmed') {
    const updatedTrip = await recalculateTripParticipants(db, participant.trip_id)
    await syncTravelBuddyRequestOnApprove(db, participant)
    return { participant, trip: updatedTrip }
  }
  if (status === 'cancelled') {
    const err = new Error('Participant request was rejected')
    err.status = 400
    throw err
  }

  const trip = await db.get('travel_trips', participant.trip_id)
  if (!trip) {
    const err = new Error('Trip not found')
    err.status = 404
    throw err
  }

  const allParticipants = await db.all('trip_participants')
  const confirmedCount = countParticipantsForTrip(
    allParticipants,
    trip.id,
    'confirmed'
  )
  if (confirmedCount >= (Number(trip.max_participants) || 10)) {
    const err = new Error('Trip is full')
    err.status = 400
    throw err
  }

  const updatedParticipant = await db.update('trip_participants', participantId, {
    status: 'confirmed',
  })
  const updatedTrip = await recalculateTripParticipants(db, participant.trip_id)
  await syncTravelBuddyRequestOnApprove(db, updatedParticipant)

  return { participant: updatedParticipant, trip: updatedTrip }
}

async function rejectParticipant(db, participantId) {
  const participant = await db.get('trip_participants', participantId)
  if (!participant) {
    const err = new Error('Participant not found')
    err.status = 404
    throw err
  }
  const updated = await db.update('trip_participants', participantId, {
    status: 'cancelled',
  })
  await recalculateTripParticipants(db, participant.trip_id)
  return updated
}

async function syncTravelBuddyRequestOnApprove(db, participant) {
  try {
    const requests = await db.all('requests')
    for (const r of requests) {
      if (r.request_type !== 'travel_buddy') continue
      if (r.status === 'completed') continue
      const data = parseRequestData(r.request_data)
      const matchByParticipant = sameId(data.participantId, participant.id)
      const matchByUser =
        sameId(data.tripId, participant.trip_id) &&
        participant.user_id &&
        sameId(r.user_id, participant.user_id)
      const matchByGuest =
        sameId(data.tripId, participant.trip_id) &&
        participant.guest_email &&
        data.guestEmail &&
        String(data.guestEmail).toLowerCase() ===
          String(participant.guest_email).toLowerCase()
      if (matchByParticipant || matchByUser || matchByGuest) {
        await db.update('requests', r.id, { status: 'completed' })
      }
    }
  } catch (e) {
    console.warn('Could not sync travel_buddy request on approve:', e.message)
  }
}

/** Fix stale current_participants on all trips (idempotent). */
async function recalculateAllTripCounts(db) {
  const trips = await db.all('travel_trips')
  for (const trip of trips) {
    await recalculateTripParticipants(db, trip.id)
  }
}

function enrichRequest(request) {
  return {
    ...request,
    request_data: parseRequestData(request.request_data),
  }
}

module.exports = {
  sameId,
  parseRequestData,
  participantStatus,
  normalizeDateKey,
  eachDayInRange,
  enrichTrip,
  enrichRequest,
  recalculateTripParticipants,
  recalculateAllTripCounts,
  buildTripCalendarDeals,
  expandCalendarDealsToDays,
  mergeCalendarDeals,
  primaryDealForDay,
  approveParticipant,
  rejectParticipant,
  syncTravelBuddyRequestOnApprove,
  countParticipantsForTrip,
}
