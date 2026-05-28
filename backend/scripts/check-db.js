/**
 * Verify database connectivity (Neon Postgres or local JSON).
 * Usage: node scripts/check-db.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') })

const driver = (process.env.DATABASE_DRIVER || 'postgres').toLowerCase()

async function main() {
  console.log(`DATABASE_DRIVER=${driver}`)

  if (driver === 'json') {
    const db = require('../db-json')
    const packages = await db.all('packages')
    console.log('OK — using local data.json')
    console.log(`  packages: ${packages.length} row(s)`)
    process.exit(0)
  }

  if (!process.env.DATABASE_URL) {
    console.error('Missing DATABASE_URL in backend/.env')
    console.error('See backend/NEON_R2_SETUP.md')
    process.exit(1)
  }

  const db = require('../db-postgres')
  const tables = ['packages', 'users', 'crazy_deals', 'testimonials', 'requests']

  for (const table of tables) {
    try {
      const rows = await db.all(table)
      console.log(`  OK  ${table}: ${rows.length} row(s)`)
    } catch (err) {
      const msg = err.message || String(err)
      if (err.code === '42P01' || msg.includes('does not exist')) {
        console.warn(`  WARN ${table}: missing — run schema.sql + schema-extras.sql in Neon SQL Editor`)
      } else {
        console.error(`  FAIL ${table}:`, msg)
        process.exit(1)
      }
    }
  }

  console.log('\nNeon/Postgres connection looks good.')
  process.exit(0)
}

main().catch((err) => {
  console.error(err.message || err)
  process.exit(1)
})
