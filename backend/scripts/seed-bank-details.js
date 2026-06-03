/**
 * Replace active bank_details with DEFAULT_BANK_DETAILS.
 * Usage: node scripts/seed-bank-details.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') })

const db = require('../db')
const { DEFAULT_BANK_DETAILS } = require('../lib/defaultBankDetails')

async function seedBankDetails() {
  console.log('Seeding bank details...')

  const existing = await db.all('bank_details')
  for (const row of existing) {
    if (row.active) {
      await db.update('bank_details', row.id, { active: false })
    }
  }

  for (const detail of DEFAULT_BANK_DETAILS) {
    const inserted = await db.insert('bank_details', {
      ...detail,
      active: true,
    })
    console.log(`  + ${inserted.bank_name} (${inserted.currency}) — ${inserted.account_number}`)
  }

  console.log(`Done. ${DEFAULT_BANK_DETAILS.length} active bank accounts.`)
}

seedBankDetails()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seed bank details failed:', err)
    process.exit(1)
  })
