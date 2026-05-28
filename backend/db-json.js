const fs = require('fs').promises
const path = require('path')

const DATA_FILE = path.join(__dirname, 'data.json')

async function readDb() {
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf8')
    return JSON.parse(raw)
  } catch (err) {
    if (err.code === 'ENOENT') {
      const empty = {}
      await writeDb(empty)
      return empty
    }
    throw err
  }
}

async function writeDb(data) {
  await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2), 'utf8')
}

function ensureTable(db, table) {
  if (!Array.isArray(db[table])) {
    db[table] = []
  }
  return db[table]
}

async function all(table) {
  const db = await readDb()
  return [...ensureTable(db, table)]
}

async function get(table, id) {
  const rows = await all(table)
  return rows.find((row) => String(row.id) === String(id)) || null
}

async function insert(table, row) {
  const db = await readDb()
  const rows = ensureTable(db, table)
  const nextId = rows.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1
  const now = new Date().toISOString()
  const record = {
    id: nextId,
    created_at: now,
    updated_at: now,
    ...row,
  }
  rows.push(record)
  await writeDb(db)
  return record
}

async function update(table, id, patch) {
  const db = await readDb()
  const rows = ensureTable(db, table)
  const index = rows.findIndex((row) => String(row.id) === String(id))
  if (index === -1) {
    const err = new Error(`No row in ${table} with id ${id}`)
    err.code = 'PGRST116'
    throw err
  }
  const updated = {
    ...rows[index],
    ...patch,
    updated_at: new Date().toISOString(),
  }
  rows[index] = updated
  await writeDb(db)
  return updated
}

async function remove(table, id) {
  const db = await readDb()
  const rows = ensureTable(db, table)
  const index = rows.findIndex((row) => String(row.id) === String(id))
  if (index === -1) {
    return { ok: true }
  }
  rows.splice(index, 1)
  await writeDb(db)
  return { ok: true }
}

module.exports = { all, get, insert, update, remove, driver: 'json' }
