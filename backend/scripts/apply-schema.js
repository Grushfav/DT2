/**
 * Apply schema.sql and schema-extras.sql to Neon/Postgres.
 * Safe to re-run: skips "already exists" errors.
 * Usage: node scripts/apply-schema.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') })
const fs = require('fs')
const path = require('path')
const { Pool } = require('pg')

const SKIP_ERROR_CODES = new Set([
  '42710', // duplicate_object
  '42P07', // duplicate_table
  '42701', // duplicate_column
  '42P16', // invalid_table_definition (constraint already exists)
  '23505', // unique_violation on idempotent inserts in extras
])

function shouldSkipError(err) {
  if (SKIP_ERROR_CODES.has(err.code)) return true
  const msg = err.message || ''
  return (
    msg.includes('already exists') ||
    msg.includes('duplicate key') ||
    msg.includes('multiple primary keys')
  )
}

/** Remove `--` line comments (semicolons in comments broke statement splitting). */
function stripLineComments(sql) {
  return sql
    .split('\n')
    .map((line) => {
      const idx = line.indexOf('--')
      if (idx === -1) return line
      return line.slice(0, idx)
    })
    .join('\n')
}

/** Split SQL on semicolons, respecting $$ ... $$ blocks. */
function splitSqlStatements(sql) {
  const cleaned = stripLineComments(sql)
  const statements = []
  let buf = ''
  let i = 0

  while (i < cleaned.length) {
    if (cleaned[i] === '$') {
      const match = cleaned.slice(i).match(/^\$([A-Za-z0-9_]*)\$/)
      if (match) {
        const tag = match[0]
        buf += tag
        i += tag.length
        const end = cleaned.indexOf(tag, i)
        if (end === -1) throw new Error('Unclosed dollar-quoted string in SQL file')
        buf += cleaned.slice(i, end + tag.length)
        i = end + tag.length
        continue
      }
    }

    if (cleaned[i] === ';') {
      const trimmed = buf.trim()
      if (trimmed && !trimmed.split('\n').every((line) => line.trim().startsWith('--') || line.trim() === '')) {
        statements.push(trimmed)
      }
      buf = ''
      i++
      continue
    }

    buf += cleaned[i]
    i++
  }

  const trimmed = buf.trim()
  if (trimmed && !trimmed.split('\n').every((line) => line.trim().startsWith('--') || line.trim() === '')) {
    statements.push(trimmed)
  }

  return statements
}

async function runFile(pool, filename) {
  const filePath = path.join(__dirname, '..', filename)
  const sql = fs.readFileSync(filePath, 'utf8')
  const statements = splitSqlStatements(sql)
  console.log(`Running ${filename} (${statements.length} statements)...`)

  let applied = 0
  let skipped = 0

  for (const statement of statements) {
    try {
      await pool.query(statement)
      applied++
    } catch (err) {
      if (shouldSkipError(err)) {
        skipped++
      } else {
        throw err
      }
    }
  }

  console.log(`  Done: ${filename} (${applied} applied, ${skipped} skipped)`)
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
    console.log('\nSchema apply complete.')
  } finally {
    await pool.end()
  }
}

main().catch((err) => {
  console.error('Schema apply failed:', err.message)
  process.exit(1)
})
