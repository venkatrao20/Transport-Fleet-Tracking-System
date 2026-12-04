import { pool } from './db.js'

export async function audit(userId, action, entityType = null, entityId = null, details = {}) {
  await pool.query(
    `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
     VALUES ($1,$2,$3,$4,$5)`,
    [userId || null, action, entityType, entityId == null ? null : String(entityId), JSON.stringify(details)],
  )
}

export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)
}
