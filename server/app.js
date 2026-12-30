import express from 'express';
import cookieParser from 'cookie-parser';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { authRoutes } from './routes/auth.js';
import { plannerRoutes } from './routes/planner.js';

export function createApp(db, generator) {
  const app = express();
  app.use(express.json(), cookieParser());
  app.use('/api/auth', authRoutes(db));
  app.use('/api/planner', plannerRoutes(db, generator));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  // In production Express also serves the built React app.
  const dist = fileURLToPath(new URL('../client/dist', import.meta.url));
  if (existsSync(dist)) app.use(express.static(dist));

  app.use((err, req, res, next) => {
    console.error(err);
    res.status(err.status ?? 500).json({ error: err.expose ? err.message : 'Something went wrong' });
  });
  return app;
}
