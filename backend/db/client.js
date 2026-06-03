const { Pool } = require('pg')
const { drizzle } = require('drizzle-orm/node-postgres')
const schema = require('./schema')

let pool
let db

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

function getDb() {
  if (!db) {
    db = drizzle(getPool(), { schema })
  }
  return db
}

module.exports = {
  getPool,
  getDb,
  schema,
}
