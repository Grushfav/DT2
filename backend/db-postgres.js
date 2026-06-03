const { Pool } = require('pg')
require('dotenv').config()

const ALLOWED_TABLES = new Set([
  'posts',
  'packages',
  'users',
  'crazy_deals',
  'affordable_destinations',
  'chat_messages',
  'calendar_deals',
  'form_drafts',
  'requests',
  'travel_trips',
  'trip_participants',
  'testimonials',
  'bank_details',
  'admin_activity_logs',
])

let pool

function getPool() {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL
    if (!connectionString) {
      throw new Error(
        'Missing DATABASE_URL. Get a connection string from Neon: Dashboard → Connection details.'
      )
    }
    pool = new Pool({
      connectionString,
      ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: true },
    })
  }
  return pool
}

function assertTable(table) {
  if (!ALLOWED_TABLES.has(table)) {
    throw new Error(`Invalid table name: ${table}`)
  }
}

/** pg sends JS arrays as Postgres arrays; JSONB columns need JSON strings. */
function serializeValue(value) {
  if (value === null || value === undefined) return value
  if (typeof value === 'object') {
    if (value instanceof Date) return value
    if (Buffer.isBuffer(value)) return value
    return JSON.stringify(value)
  }
  return value
}

async function all(table) {
  assertTable(table)
  const { rows } = await getPool().query(`SELECT * FROM ${table}`)
  return rows
}

async function get(table, id) {
  assertTable(table)
  const { rows } = await getPool().query(
    `SELECT * FROM ${table} WHERE id = $1 LIMIT 1`,
    [id]
  )
  return rows[0] || null
}

async function insert(table, row) {
  assertTable(table)
  const keys = Object.keys(row)
  if (keys.length === 0) {
    throw new Error('insert requires at least one column')
  }
  const columns = keys.map((k) => `"${k}"`).join(', ')
  const placeholders = keys.map((_, i) => `$${i + 1}`).join(', ')
  const values = keys.map((k) => serializeValue(row[k]))
  const { rows } = await getPool().query(
    `INSERT INTO ${table} (${columns}) VALUES (${placeholders}) RETURNING *`,
    values
  )
  return rows[0]
}

async function update(table, id, patch) {
  assertTable(table)
  const keys = Object.keys(patch)
  if (keys.length === 0) {
    return get(table, id)
  }
  const setClause = keys.map((k, i) => `"${k}" = $${i + 1}`).join(', ')
  const values = [...keys.map((k) => serializeValue(patch[k])), id]
  const { rows } = await getPool().query(
    `UPDATE ${table} SET ${setClause} WHERE id = $${keys.length + 1} RETURNING *`,
    values
  )
  if (rows.length === 0) {
    const err = new Error(`No row in ${table} with id ${id}`)
    err.code = 'PGRST116'
    throw err
  }
  return rows[0]
}

async function remove(table, id) {
  assertTable(table)
  await getPool().query(`DELETE FROM ${table} WHERE id = $1`, [id])
  return { ok: true }
}

module.exports = {
  all,
  get,
  insert,
  update,
  remove,
  driver: 'postgres',
  getPool,
}
