import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../server/app.js';
import { createDb } from '../server/db.js';

let db, app;
beforeAll(async () => {
  db = await createDb(''); // always the in-memory database, never the real one
  app = createApp(db);
});
afterAll(() => db.close());

async function loginAs(email, password) {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email, password }).expect(200);
  return agent;
}

describe('role access', () => {
  it('rejects a visitor who is not logged in', async () => {
    await request(app).get('/api/planner/briefs').expect(401);
  });

  it('rejects a wrong password', async () => {
    await request(app).post('/api/auth/login')
      .send({ email: 'marketing@example.edu', password: 'wrong' }).expect(401);
  });

  it('allows a marketing user', async () => {
    const agent = await loginAs('marketing@example.edu', 'marketing123');
    await agent.get('/api/planner/briefs').expect(200);
  });

  it('blocks an admissions advisor at the API', async () => {
    const agent = await loginAs('advisor@example.edu', 'advisor123');
    await agent.get('/api/planner/briefs').expect(403);
  });
});
