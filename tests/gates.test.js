import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../server/app.js';
import { createDb } from '../server/db.js';
import { templateGenerator } from '../server/generator/template.js';

let db, app, marketing, advisor;
const login = async (email, password) => {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email, password }).expect(200);
  return agent;
};
beforeAll(async () => {
  db = await createDb(''); // in-memory database
  app = createApp(db, templateGenerator);
  marketing = await login('marketing@example.edu', 'marketing123');
  advisor = await login('advisor@example.edu', 'advisor123');
});
afterAll(() => db.close());

const BRIEF = {
  event_type: 'Webinar', program: 'Online MBA', title: 'Online MBA Webinar', starts_at: '2030-01-14T18:00',
  audience: 'Working professionals', registration_goal: 100, paid_budget: 4000,
};
const newCampaign = async () => (await marketing.post('/api/planner/briefs').send(BRIEF).expect(201)).body.id;
const view = async (id) => (await marketing.get(`/api/planner/briefs/${id}`).expect(200)).body;
const drafted = async () => {
  const id = await newCampaign();
  await marketing.post(`/api/planner/briefs/${id}/approve-plan`).expect(200);
  return { id, assets: (await view(id)).assets };
};
const approveAll = async (assets) => {
  for (const a of assets) await marketing.post(`/api/planner/assets/${a.id}/approve`).expect(200);
};
const launch = (id, agent = marketing) => agent.post(`/api/planner/briefs/${id}/launch`).send({ confirm: true });

describe('approval gates and roles', () => {
  it('blocks a plan that exceeds the paid budget', async () => {
    const id = await newCampaign();
    const google = (await view(id)).options.find((o) => o.channel === 'google');
    await marketing.patch(`/api/planner/options/${google.id}`).send({ budget: 9000 }).expect(200);
    await marketing.post(`/api/planner/briefs/${id}/approve-plan`).expect(400);
  });

  it('refuses launch until every asset is approved', async () => {
    const { id, assets } = await drafted();
    await approveAll(assets.slice(1));
    await launch(id).expect(409);
    await approveAll(assets.slice(0, 1));
    await launch(id).expect(200);
  });

  it('requires confirmation and launches only once', async () => {
    const { id, assets } = await drafted();
    await approveAll(assets);
    await marketing.post(`/api/planner/briefs/${id}/launch`).send({}).expect(400);
    await launch(id).expect(200);
    await launch(id).expect(409);
  });

  it('removes approval on edit and blocks re-approval of failing copy', async () => {
    const { id, assets } = await drafted();
    await approveAll(assets);
    const google = assets.find((a) => a.channel === 'google');
    const content = { ...google.content, headlines: ['Guaranteed admission', 'a', 'b'] };
    await marketing.put(`/api/planner/assets/${google.id}`).send({ content }).expect(200);
    expect((await view(id)).assets.find((a) => a.id === google.id).status).toBe('draft');
    await marketing.post(`/api/planner/assets/${google.id}/approve`).expect(422);
    await launch(id).expect(409);
  });

  it('keeps the advisor out of every planner action', async () => {
    const { id, assets } = await drafted();
    await advisor.get(`/api/planner/briefs/${id}`).expect(403);
    await advisor.post('/api/planner/briefs').send(BRIEF).expect(403);
    await advisor.post(`/api/planner/assets/${assets[0].id}/approve`).expect(403);
    await launch(id, advisor).expect(403);
  });

  it('logs who approved, edited and launched', async () => {
    const { id, assets } = await drafted();
    await marketing.put(`/api/planner/assets/${assets[0].id}`).send({ content: assets[0].content }).expect(200);
    await approveAll(assets);
    await launch(id).expect(200);
    const { audit } = await view(id);
    const actions = audit.map((row) => row.action);
    expect(actions).toEqual(expect.arrayContaining(['plan.approved', 'asset.edited', 'asset.approved', 'campaign.launched']));
    expect(audit.every((row) => row.user_name === 'Maya Marketing' && row.created_at)).toBe(true);
  });
});
