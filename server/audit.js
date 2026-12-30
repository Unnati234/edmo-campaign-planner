export function logAction(db, userId, action, details = {}) {
  return db.query('INSERT INTO audit_logs (user_id, action, details) VALUES ($1, $2, $3)', [
    userId,
    action,
    JSON.stringify(details),
  ]);
}
