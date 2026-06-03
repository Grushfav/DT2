/**
 * Add images JSONB column to travel_trips (idempotent).
 * Usage: node scripts/migrate-travel-trips-images.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') })
const { Pool } = require('pg')

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is required')
    process.exit(1)
  }

  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: true },
  })

  try {
    await pool.query(`
      ALTER TABLE travel_trips
        ADD COLUMN IF NOT EXISTS images JSONB DEFAULT '[]'::jsonb
    `)

    const { rowCount } = await pool.query(`
      UPDATE travel_trips
      SET images = CASE
        WHEN image_url IS NOT NULL AND image_url != '' THEN jsonb_build_array(image_url)
        ELSE '[]'::jsonb
      END
      WHERE images IS NULL OR images = '[]'::jsonb
    `)

    const { rows } = await pool.query(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_name = 'travel_trips' AND column_name IN ('images', 'image_url')
      ORDER BY column_name
    `)

    console.log('Migration OK: travel_trips.images column ready')
    console.log('Backfilled rows:', rowCount)
    console.log('Columns:', rows)
  } finally {
    await pool.end()
  }
}

main().catch((err) => {
  console.error('Migration failed:', err.message)
  process.exit(1)
})
