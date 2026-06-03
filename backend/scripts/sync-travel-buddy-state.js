/**
 * One-time repair: recalc trip counts + complete requests for confirmed participants.
 * Usage: node scripts/sync-travel-buddy-state.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') })
const db = require('../db')
const travelBuddy = require('../lib/travelBuddy')

async function main() {
  await travelBuddy.recalculateAllTripCounts(db)

  const participants = await db.all('trip_participants')
  const confirmed = participants.filter(
    (p) => travelBuddy.participantStatus(p) === 'confirmed'
  )

  for (const p of confirmed) {
    await travelBuddy.syncTravelBuddyRequestOnApprove(db, p)
  }

  console.log(`Synced ${confirmed.length} confirmed participant(s).`)
  const trips = await db.all('travel_trips')
  for (const t of trips) {
    console.log(`  Trip ${t.id}: ${t.current_participants}/${t.max_participants} (${t.status})`)
  }
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
