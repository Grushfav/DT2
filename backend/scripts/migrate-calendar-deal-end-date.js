/**
 * Add deal_end_date to calendar_deals for multi-day events (idempotent).
 * Usage: node scripts/migrate-calendar-deal-end-date.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') })
const { Pool } = require('pg')

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
  await pool.query(`
    ALTER TABLE calendar_deals
      ADD COLUMN IF NOT EXISTS deal_end_date DATE;
  `)
  console.log('Migration OK: calendar_deals.deal_end_date ready')
  await pool.end()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
