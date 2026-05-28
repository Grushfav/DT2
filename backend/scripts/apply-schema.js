/**
 * Apply schema.sql and schema-extras.sql to Neon/Postgres.
 * Usage: node scripts/apply-schema.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') })
const fs = require('fs')
const path = require('path')
const { Pool } = require('pg')

async function runFile(pool, filename) {
  const filePath = path.join(__dirname, '..', filename)
  const sql = fs.readFileSync(filePath, 'utf8')
  console.log(`Running ${filename}...`)
  await pool.query(sql)
  console.log(`  Done: ${filename}`)
}

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is required')
    process.exit(1)
  }

  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: true },
  })

  try {
    await runFile(pool, 'schema.sql')
    await runFile(pool, 'schema-extras.sql')
    const { rows } = await pool.query(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1`
    )
    console.log('\nTables:', rows.map((r) => r.table_name).join(', '))
  } finally {
    await pool.end()
  }
}

main().catch((err) => {
  console.error('Schema apply failed:', err.message)
  process.exit(1)
})
