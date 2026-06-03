/**
 * Extract admin.html body + script into frontend admin module.
 * Run: node scripts/extract-admin-panel.js
 */
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..')
const html = fs.readFileSync(path.join(root, 'backend/admin.html'), 'utf8')

const bodyStart = html.indexOf('<body>') + 6
const bodyEnd = html.indexOf('<script>')
let body = html.slice(bodyStart, bodyEnd).trim()
// class -> className for JSX raw import usage (keep as HTML string)
const scriptStart = bodyEnd + 8
const scriptEnd = html.lastIndexOf('</script>')

let script = html.slice(scriptStart, scriptEnd).trim()

// Use API from React instead of window.location.origin
script = script.replace(
  /function getApiBase\(\) \{[\s\S]*?\n      \}/,
  `function getApiBase() {
        return deps.apiBase || ''
      }`
)

// JWT-only admin auth (no x-admin-key)
script = script.replace(
  /\s*\/\/ Always send admin key[\s\S]*?headersObj\['x-admin-key'\][^\n]*\n/g,
  '\n'
)
script = script.replace(
  /const headersObj = \{\s*'x-admin-key': localStorage\.getItem\('admin_key'\) \|\| 'secret-admin-key'\s*\}/,
  'const headersObj = {}'
)

// Logout via React router
script = script.replace(
  /function handleLogout\(\) \{[\s\S]*?window\.location\.href = frontendUrl[\s\S]*?\n        \}\n      \}/,
  `function handleLogout() {
        if (confirm('Are you sure you want to logout?')) {
          localStorage.removeItem('auth_token')
          localStorage.removeItem('chat_session_id')
          localStorage.removeItem('last_read_timestamp')
          logout()
        }
      }`
)

const wrapped = `/**
 * Admin panel logic (from backend/admin.html).
 * Initialized after React mounts AdminPanel markup.
 */
export function initAdminPanel(deps = {}) {
  const navigate = deps.navigate || (() => {})
  const logout = deps.logout || (() => {})
  const intervals = []

  function trackInterval(id) {
    intervals.push(id)
    return id
  }

${script.split('\n').map((line) => '  ' + line).join('\n')}

  return {
    showView,
    cleanup() {
      intervals.forEach((id) => clearInterval(id))
    },
  }
}
`

const outDir = path.join(root, 'frontend/src/admin/legacy')
fs.mkdirSync(outDir, { recursive: true })
fs.writeFileSync(path.join(outDir, 'adminPanelInit.js'), wrapped)
fs.writeFileSync(path.join(outDir, 'adminBody.html'), body)
fs.copyFileSync(
  path.join(root, 'backend/admin.css'),
  path.join(root, 'frontend/src/admin/admin.css')
)

console.log('Created frontend/src/admin/legacy/adminPanelInit.js')
console.log('Copied frontend/src/admin/admin.css')
