require('dotenv').config()

const driver = (process.env.DATABASE_DRIVER || 'postgres').toLowerCase()

if (driver === 'json') {
  module.exports = require('./db-json')
} else if (driver === 'postgres' || driver === 'neon') {
  module.exports = require('./db-postgres')
} else {
  throw new Error(
    `Unknown DATABASE_DRIVER="${driver}". Use "postgres" (Neon) or "json" (local file).`
  )
}
