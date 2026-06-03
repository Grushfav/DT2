/**
 * Create admin_activity_logs table (idempotent).
 * Usage: node scripts/migrate-admin-activity-log.js
 */
require('dotenv').config()
const { getPool } = require('../db-postgres')

async function main() {
  const pool = getPool()
  await pool.query(`
    CREATE TABLE IF NOT EXISTS admin_activity_logs (
      id BIGSERIAL PRIMARY KEY,
      admin_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
      admin_email TEXT,
      admin_name TEXT,
      action TEXT NOT NULL CHECK (action IN ('create', 'update', 'delete', 'approve', 'reject')),
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      summary TEXT NOT NULL,
      details JSONB,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_created
      ON admin_activity_logs(created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_entity
      ON admin_activity_logs(entity_type, created_at DESC);
  `)
  console.log('Migration OK: admin_activity_logs table ready')
  await pool.end()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
