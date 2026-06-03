const { eq } = require('drizzle-orm')
const { getPool, getDb } = require('./db/client')
const { tableMap } = require('./db/schema')

const ALLOWED_TABLES = new Set(Object.keys(tableMap))

function assertTable(table) {
  if (!ALLOWED_TABLES.has(table)) {
    throw new Error(`Invalid table name: ${table}`)
  }
}

function prepareValues(row) {
  const values = {}
  for (const [key, value] of Object.entries(row)) {
    if (value !== undefined) values[key] = value
  }
  return values
}

async function all(table) {
  assertTable(table)
  const db = getDb()
  return db.select().from(tableMap[table])
}

async function get(table, id) {
  assertTable(table)
  const db = getDb()
  const t = tableMap[table]
  const rows = await db.select().from(t).where(eq(t.id, id)).limit(1)
  return rows[0] || null
}

async function insert(table, row) {
  assertTable(table)
  const db = getDb()
  const t = tableMap[table]
  const rows = await db.insert(t).values(prepareValues(row)).returning()
  return rows[0]
}

async function update(table, id, patch) {
  assertTable(table)
  const db = getDb()
  const t = tableMap[table]
  const values = prepareValues(patch)
  if (Object.keys(values).length === 0) {
    return get(table, id)
  }
  const rows = await db.update(t).set(values).where(eq(t.id, id)).returning()
  if (rows.length === 0) {
    const err = new Error(`No row in ${table} with id ${id}`)
    err.code = 'PGRST116'
    throw err
  }
  return rows[0]
}

async function remove(table, id) {
  assertTable(table)
  const db = getDb()
  const t = tableMap[table]
  await db.delete(t).where(eq(t.id, id))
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
  getDb,
  drizzle: getDb,
  schema: require('./db/schema'),
}
