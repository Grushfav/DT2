/**
 * Test Neon DB, R2 bucket, and API endpoints.
 * Usage: node scripts/test-connections.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') })

const http = require('http')

const results = []

function pass(name, detail) {
  results.push({ name, ok: true, detail })
  console.log(`✅ ${name}: ${detail}`)
}

function fail(name, detail) {
  results.push({ name, ok: false, detail })
  console.log(`❌ ${name}: ${detail}`)
}

function warn(name, detail) {
  results.push({ name, ok: null, detail })
  console.log(`⚠️  ${name}: ${detail}`)
}

async function testDatabase() {
  const driver = process.env.DATABASE_DRIVER || 'postgres'
  console.log('\n--- Database ---')

  if (driver === 'json') {
    const db = require('../db-json')
    const rows = await db.all('packages')
    pass('Database (JSON)', `${rows.length} package(s) in data.json`)
    return
  }

  if (!process.env.DATABASE_URL) {
    fail('Database (Neon)', 'DATABASE_URL not set')
    return
  }

  try {
    const db = require('../db-postgres')
    await db.getPool().query('SELECT 1 AS ok')
    pass('Database (Neon)', 'Connected (SELECT 1)')

    const tables = ['packages', 'users', 'crazy_deals', 'testimonials', 'requests']
    for (const table of tables) {
      try {
        const rows = await db.all(table)
        pass(`Table: ${table}`, `${rows.length} row(s)`)
      } catch (err) {
        if (err.code === '42P01' || (err.message && err.message.includes('does not exist'))) {
          fail(`Table: ${table}`, 'Missing — run schema.sql + schema-extras.sql')
        } else {
          fail(`Table: ${table}`, err.message)
        }
      }
    }
  } catch (err) {
    fail('Database (Neon)', err.message)
  }
}

async function testR2() {
  console.log('\n--- Cloudflare R2 ---')

  const required = ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET_NAME']
  const missing = required.filter((k) => !process.env[k])
  if (missing.length) {
    fail('R2 config', `Missing: ${missing.join(', ')}`)
    return
  }

  const publicUrl = process.env.R2_PUBLIC_URL || ''
  if (publicUrl.includes('cloudflarestorage.com')) {
    warn(
      'R2_PUBLIC_URL',
      'Looks like the S3 API endpoint, not a public URL. Use https://pub-xxx.r2.dev or a custom domain'
    )
  } else if (!publicUrl) {
    warn('R2_PUBLIC_URL', 'Not set — uploaded images may not load in the browser')
  } else {
    pass('R2_PUBLIC_URL', 'Set (verify it loads images in a browser)')
  }

  try {
    const storage = require('../storage')
    const testKey = `_connection-test/${Date.now()}.txt`
    const body = Buffer.from('bt2-connection-test')

    const uploaded = await storage.uploadFile('images', testKey, body, {
      contentType: 'text/plain',
    })
    pass('R2 upload', `OK → key: ${uploaded.path}`)

    const listed = await storage.listFiles('images', '_connection-test')
    const found = listed.some((f) => f.name && uploaded.path.endsWith(f.name))
    if (found || listed.length > 0) {
      pass('R2 list', `${listed.length} object(s) under _connection-test/`)
    } else {
      warn('R2 list', 'Upload succeeded but list returned empty (may be eventual consistency)')
    }

    const publicImageUrl = storage.getPublicUrl(process.env.R2_BUCKET_NAME, uploaded.path)
    pass('R2 public URL', publicImageUrl)

    await storage.deleteFile('images', uploaded.path)
    pass('R2 delete', 'Test object removed')
  } catch (err) {
    fail('R2 operations', err.message)
  }
}

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https') ? require('https') : http
    lib
      .get(url, (res) => {
        let data = ''
        res.on('data', (c) => (data += c))
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(data) })
          } catch {
            resolve({ status: res.statusCode, body: data })
          }
        })
      })
      .on('error', reject)
  })
}

async function testApi() {
  console.log('\n--- API endpoints ---')
  const base = `http://localhost:${process.env.PORT || 4000}`
  const endpoints = [
    '/api/packages',
    '/api/crazy-deals',
    '/api/affordable-destinations',
    '/api/calendar-deals',
    '/api/travel-trips?status=open',
    '/api/testimonials',
  ]

  let serverUp = false
  try {
    const health = await fetchJson(`${base}/api/packages`)
    serverUp = true
    if (health.status === 200) {
      const count = Array.isArray(health.body) ? health.body.length : '?'
      pass('API server', `Running at ${base}`)
      pass('GET /api/packages', `200 — ${count} package(s)`)
    } else {
      fail('GET /api/packages', `HTTP ${health.status}`)
    }
  } catch (err) {
    if (err.code === 'ECONNREFUSED') {
      warn('API server', `Not running on ${base} — start with: npm start`)
      return
    }
    fail('API server', err.message)
    return
  }

  if (!serverUp) return

  for (const path of endpoints.slice(1)) {
    try {
      const { status, body } = await fetchJson(`${base}${path}`)
      if (status === 200) {
        const count = Array.isArray(body) ? body.length : 'ok'
        pass(`GET ${path}`, `200 — ${count}`)
      } else {
        const errMsg = body?.error || JSON.stringify(body).slice(0, 80)
        fail(`GET ${path}`, `HTTP ${status}: ${errMsg}`)
      }
    } catch (err) {
      fail(`GET ${path}`, err.message)
    }
  }
}

async function main() {
  console.log('BT2 connection tests\n')
  await testDatabase()
  await testR2()
  await testApi()

  const failed = results.filter((r) => r.ok === false).length
  const warned = results.filter((r) => r.ok === null).length
  console.log(`\n--- Summary: ${failed} failed, ${warned} warning(s) ---\n`)
  process.exit(failed > 0 ? 1 : 0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
