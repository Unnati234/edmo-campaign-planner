import jwt from 'jsonwebtoken';

function secret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') throw new Error('JWT_SECRET is not set');
  return 'local-development-only';
}

export const signToken = (user) => jwt.sign({ id: user.id }, secret(), { expiresIn: '8h' });

// The role is read from the database, never taken from the browser.
export const requireAuth = (db) => async (req, res, next) => {
  let payload;
  try {
    payload = jwt.verify(req.cookies.token, secret());
  } catch {
    return res.status(401).json({ error: 'Please log in' });
  }
  const { rows } = await db.query('SELECT id, name, email, role FROM users WHERE id = $1', [payload.id]);
  if (!rows[0]) return res.status(401).json({ error: 'Please log in' });
  req.user = rows[0];
  next();
};

export const requireRole = (role) => (req, res, next) => {
  if (req.user.role !== role) return res.status(403).json({ error: 'You do not have access to the planner' });
  next();
};
