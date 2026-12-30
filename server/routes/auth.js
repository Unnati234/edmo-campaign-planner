import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { signToken, requireAuth } from '../auth.js';

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.NODE_ENV === 'production',
});

export function authRoutes(db) {
  const router = Router();

  router.post('/login', async (req, res) => {
    const { email = '', password = '' } = req.body ?? {};
    const { rows } = await db.query('SELECT * FROM users WHERE email = $1', [String(email)]);
    const user = rows[0];
    if (!user || !(await bcrypt.compare(String(password), user.password_hash))) {
      return res.status(401).json({ error: 'Wrong email or password' });
    }
    res.cookie('token', signToken(user), { ...cookieOptions(), maxAge: 8 * 60 * 60 * 1000 });
    res.json({ name: user.name, role: user.role });
  });

  router.post('/logout', (req, res) => {
    res.clearCookie('token', cookieOptions());
    res.status(204).end();
  });

  router.get('/me', requireAuth(db), (req, res) => {
    res.json({ name: req.user.name, role: req.user.role });
  });

  return router;
}
