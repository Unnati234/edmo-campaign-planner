import { readFile } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import bcrypt from 'bcryptjs';

// Fictional demo accounts
const DEMO_USERS = [
  ['Maya Marketing', 'marketing@example.edu', 'marketing123', 'marketing'],
  ['Arjun Advisor', 'advisor@example.edu', 'advisor123', 'advisor'],
];

// Hosted Postgres when a URL is given, otherwise PGlite (Postgres inside Node).
async function connect(url) {
  if (url) {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({ connectionString: url });
    return {
      query: (sql, params) => pool.query(sql, params),
      exec: (sql) => pool.query(sql),
      close: () => pool.end(),
    };
  }
  const { PGlite } = await import('@electric-sql/pglite');
  const inMemory = process.env.NODE_ENV === 'test';
  if (!inMemory) mkdirSync('.data', { recursive: true });
  const db = new PGlite(inMemory ? undefined : '.data/pg');
  return {
    query: (sql, params) => db.query(sql, params),
    exec: (sql) => db.exec(sql),
    close: () => db.close(),
  };
}

export async function createDb(url = process.env.DATABASE_URL) {
  const db = await connect(url);
  await db.exec(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
  for (const [name, email, password, role] of DEMO_USERS) {
    await db.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4) ON CONFLICT (email) DO NOTHING`,
      [name, email, await bcrypt.hash(password, 10), role],
    );
  }
  return db;
}
