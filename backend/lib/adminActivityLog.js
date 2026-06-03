/**
 * Admin activity / audit logging.
 */

async function resolveAdminActor(req, db) {
  const u = req.user || {}
  if (u.id != null) {
    try {
      const user = await db.get('users', u.id)
      if (user) {
        return {
          admin_id: user.id,
          admin_email: user.email,
          admin_name: user.name || user.email,
        }
      }
    } catch (_) {
      /* fall through */
    }
  }
  if (u.email) {
    return {
      admin_id: u.id ?? null,
      admin_email: u.email,
      admin_name: u.email,
    }
  }
  if (u.isAdmin || u.role === 'admin') {
    return {
      admin_id: null,
      admin_email: null,
      admin_name: 'Admin (API key)',
    }
  }
  return {
    admin_id: null,
    admin_email: null,
    admin_name: 'Unknown Admin',
  }
}

/**
 * Write an audit log entry. Never throws — failures are logged to console.
 */
async function logAdminActivity(db, req, { action, entityType, entityId = null, summary, details = null }) {
  try {
    const actor = await resolveAdminActor(req, db)
    await db.insert('admin_activity_logs', {
      admin_id: actor.admin_id,
      admin_email: actor.admin_email,
      admin_name: actor.admin_name,
      action,
      entity_type: entityType,
      entity_id: entityId != null ? String(entityId) : null,
      summary: summary || `${action} ${entityType}`,
      details: details || null,
    })
  } catch (err) {
    const msg = err?.message || String(err)
    if (msg.includes('admin_activity_logs') || msg.includes('does not exist') || msg.includes('Invalid table')) {
      console.warn('Admin activity log unavailable — run: node scripts/migrate-admin-activity-log.js')
    } else {
      console.error('Failed to write admin activity log:', msg)
    }
  }
}

function testimonialAction(prevStatus, nextStatus) {
  if (nextStatus === 'approved' && prevStatus !== 'approved') return 'approve'
  if (nextStatus === 'rejected' && prevStatus !== 'rejected') return 'reject'
  return 'update'
}

function requestAction(prevStatus, nextStatus, paymentStatus) {
  if (nextStatus === 'completed' && prevStatus !== 'completed') return 'approve'
  if ((nextStatus === 'rejected' || nextStatus === 'cancelled') && prevStatus !== nextStatus) return 'reject'
  if (paymentStatus === 'payment_confirmed') return 'update'
  return 'update'
}

module.exports = {
  logAdminActivity,
  testimonialAction,
  requestAction,
}
