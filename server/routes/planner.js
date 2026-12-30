import { Router } from 'express';
import { requireAuth, requireRole } from '../auth.js';
import { logAction } from '../audit.js';
import { CHANNELS } from '../channels.js';
import { recommend, totals } from '../recommend.js';
import { checkAsset, sameShape } from '../checks.js';
import { getGenerator } from '../generator/index.js';

const EVENT_TYPES = ['Webinar', 'Open house', 'Information session', 'Campus visit'];
const fail = (status, message) => Object.assign(new Error(message), { status, expose: true });

function readBrief(body = {}) {
  const text = (key, label) => {
    const value = String(body[key] ?? '').trim();
    if (!value || value.length > 120) throw fail(400, `${label} is required (120 characters or fewer).`);
    return value;
  };
  const brief = {
    event_type: text('event_type', 'Event type'),
    program: text('program', 'Program'),
    title: text('title', 'Title'),
    starts_at: text('starts_at', 'Date and time'),
    audience: text('audience', 'Audience'),
    registration_goal: Number(body.registration_goal),
    paid_budget: Number(body.paid_budget),
  };
  if (!EVENT_TYPES.includes(brief.event_type)) throw fail(400, 'Choose an event type from the list.');
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(brief.starts_at) || !(new Date(brief.starts_at) > new Date())) {
    throw fail(400, 'Date and time must be in the future.');
  }
  if (!Number.isInteger(brief.registration_goal) || brief.registration_goal < 1 || brief.registration_goal > 100000) {
    throw fail(400, 'Registration goal must be a whole number from 1 to 100000.');
  }
  if (body.paid_budget === '' || !(brief.paid_budget >= 0 && brief.paid_budget <= 10_000_000)) {
    throw fail(400, 'Paid budget must be 0 or more.');
  }
  return brief;
}

export function plannerRoutes(db, generator = getGenerator()) {
  const router = Router();
  // Every route below is protected by these two checks.
  router.use(requireAuth(db), requireRole('marketing'));

  const one = async (sql, params, message = 'Not found') => {
    const { rows } = await db.query(sql, params);
    if (!rows[0]) throw fail(404, message);
    return rows[0];
  };
  const id = (value) => {
    if (!/^\d{1,9}$/.test(value)) throw fail(404, 'Not found');
    return Number(value);
  };
  const getBrief = (briefId) => one('SELECT * FROM briefs WHERE id = $1', [id(briefId)], 'Campaign not found');
  const getOptions = async (briefId) =>
    (await db.query('SELECT * FROM campaign_options WHERE brief_id = $1 ORDER BY id', [briefId])).rows;
  const getAssets = async (briefId) =>
    (await db.query('SELECT * FROM assets WHERE brief_id = $1 ORDER BY id', [briefId])).rows;
  const requireStatus = (brief, status) => {
    if (brief.status !== status) throw fail(409, `This is not allowed while the campaign is "${brief.status}".`);
  };
  // Moves a campaign between states in one statement, so a double click cannot run a step twice.
  const move = async (briefId, from, to) => {
    const { rows } = await db.query(
      'UPDATE briefs SET status = $1 WHERE id = $2 AND status = $3 RETURNING id', [to, briefId, from]);
    if (!rows[0]) throw fail(409, 'The campaign has changed. Reload and try again.');
  };

  router.get('/briefs', async (req, res) => {
    const { rows } = await db.query('SELECT * FROM briefs ORDER BY id DESC');
    res.json(rows);
  });

  router.post('/briefs', async (req, res) => {
    const b = readBrief(req.body);
    const brief = await one(
      `INSERT INTO briefs (event_type, program, title, starts_at, audience, registration_goal, paid_budget, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [b.event_type, b.program, b.title, b.starts_at, b.audience, b.registration_goal, b.paid_budget, req.user.id]);
    for (const o of recommend(b)) {
      await db.query(
        `INSERT INTO campaign_options (brief_id, channel, audience, reason, budget, cost_per_registration, selected)
         VALUES ($1,$2,$3,$4,$5,$6,true)`,
        [brief.id, o.channel, o.audience, o.reason, o.budget, o.cpr]);
    }
    await logAction(db, req.user.id, 'brief.created', { briefId: brief.id });
    res.status(201).json({ id: brief.id });
  });

  router.get('/briefs/:id', async (req, res) => {
    const brief = await getBrief(req.params.id);
    const options = (await getOptions(brief.id)).map((o) => ({
      ...o, ...CHANNELS[o.channel], budget: Number(o.budget), cost_per_registration: Number(o.cost_per_registration),
    }));
    const assets = (await getAssets(brief.id)).map((a) => ({ ...a, issues: checkAsset(a) }));
    const launch = (await db.query('SELECT * FROM launches WHERE brief_id = $1', [brief.id])).rows[0] ?? null;
    const audit = (await db.query(
      `SELECT a.id, a.action, a.details, a.created_at, u.name AS user_name
       FROM audit_logs a JOIN users u ON u.id = a.user_id
       WHERE a.details->>'briefId' = $1 ORDER BY a.id DESC`, [String(brief.id)])).rows;
    res.json({ brief, options, totals: totals(options, brief.registration_goal), assets, launch, audit, generator: generator.name });
  });

  router.patch('/options/:id', async (req, res) => {
    const option = await one('SELECT * FROM campaign_options WHERE id = $1', [id(req.params.id)]);
    requireStatus(await getBrief(String(option.brief_id)), 'draft');
    const budget = req.body?.budget === undefined ? Number(option.budget) : Number(req.body.budget);
    const selected = req.body?.selected === undefined ? option.selected : req.body.selected === true;
    const max = CHANNELS[option.channel].maxBudget ?? 10_000_000;
    if (req.body?.budget === '' || !(budget >= 0 && budget <= max)) throw fail(400, `Budget must be from 0 to ${max}.`);
    await db.query('UPDATE campaign_options SET budget = $1, selected = $2 WHERE id = $3', [budget, selected, option.id]);
    await logAction(db, req.user.id, 'option.edited', { briefId: option.brief_id, channel: option.channel, budget, selected });
    res.json({ ok: true });
  });

  router.post('/briefs/:id/approve-plan', async (req, res) => {
    const brief = await getBrief(req.params.id);
    requireStatus(brief, 'draft');
    const options = await getOptions(brief.id);
    const chosen = options.filter((o) => o.selected);
    if (!chosen.length) throw fail(400, 'Select at least one option.');
    if (totals(options, brief.registration_goal).paid > Number(brief.paid_budget)) {
      throw fail(400, 'Selected paid channels exceed the paid budget.');
    }
    await move(brief.id, 'draft', 'generating');
    try {
      const wanted = [
        ...chosen.map((o) => ({ kind: 'ad', channel: o.channel })),
        { kind: 'landing_page', channel: null },
        { kind: 'form', channel: null },
      ];
      const drafts = await Promise.all(wanted.map(async (w) => ({
        ...w, content: await generator.generate({ brief, ...w, version: 0 }),
      })));
      for (const d of drafts) {
        await db.query('INSERT INTO assets (brief_id, kind, channel, content) VALUES ($1,$2,$3,$4)',
          [brief.id, d.kind, d.channel, JSON.stringify(d.content)]);
      }
      await move(brief.id, 'generating', 'drafting');
    } catch (err) {
      await db.query('DELETE FROM assets WHERE brief_id = $1', [brief.id]);
      await db.query("UPDATE briefs SET status = 'draft' WHERE id = $1", [brief.id]);
      throw err;
    }
    await logAction(db, req.user.id, 'plan.approved', { briefId: brief.id, channels: chosen.map((o) => o.channel) });
    res.json({ ok: true });
  });

  // Going back to the plan discards the drafts and their approvals.
  router.post('/briefs/:id/reopen-plan', async (req, res) => {
    const brief = await getBrief(req.params.id);
    await move(brief.id, 'drafting', 'draft');
    await db.query('DELETE FROM assets WHERE brief_id = $1', [brief.id]);
    await logAction(db, req.user.id, 'plan.reopened', { briefId: brief.id });
    res.json({ ok: true });
  });

  const editableAsset = async (assetId) => {
    const asset = await one('SELECT * FROM assets WHERE id = $1', [id(assetId)], 'Asset not found');
    const brief = await getBrief(String(asset.brief_id));
    requireStatus(brief, 'drafting');
    return { asset, brief };
  };
  const describe = (a) => ({ briefId: a.brief_id, asset: a.channel ?? a.kind });

  // Editing or regenerating always removes the approval.
  router.put('/assets/:id', async (req, res) => {
    const { asset } = await editableAsset(req.params.id);
    const content = req.body?.content;
    if (!sameShape(asset.content, content)) throw fail(400, 'The content has the wrong format.');
    await db.query("UPDATE assets SET content = $1, status = 'draft' WHERE id = $2", [JSON.stringify(content), asset.id]);
    await logAction(db, req.user.id, 'asset.edited', describe(asset));
    res.json({ ok: true });
  });

  router.post('/assets/:id/regenerate', async (req, res) => {
    const { asset, brief } = await editableAsset(req.params.id);
    const version = asset.version + 1;
    const content = await generator.generate({ brief, kind: asset.kind, channel: asset.channel, version });
    await db.query("UPDATE assets SET content = $1, version = $2, status = 'draft' WHERE id = $3",
      [JSON.stringify(content), version, asset.id]);
    await logAction(db, req.user.id, 'asset.regenerated', describe(asset));
    res.json({ ok: true });
  });

  router.post('/assets/:id/approve', async (req, res) => {
    const { asset } = await editableAsset(req.params.id);
    const issues = checkAsset(asset);
    if (issues.length) return res.status(422).json({ error: issues.join(' '), issues });
    await db.query("UPDATE assets SET status = 'approved' WHERE id = $1", [asset.id]);
    await logAction(db, req.user.id, 'asset.approved', describe(asset));
    res.json({ ok: true });
  });

  router.post('/briefs/:id/launch', async (req, res) => {
    const brief = await getBrief(req.params.id);
    requireStatus(brief, 'drafting');
    if (req.body?.confirm !== true) throw fail(400, 'Confirm the launch first.');
    await move(brief.id, 'drafting', 'launching');
    try {
      const assets = await getAssets(brief.id);
      const notReady = assets.filter((a) => a.status !== 'approved' || checkAsset(a).length);
      if (!assets.length || notReady.length) throw fail(409, 'Every asset must be approved before launch.');
      await db.query('INSERT INTO launches (brief_id, launched_by) VALUES ($1, $2)', [brief.id, req.user.id]);
      await move(brief.id, 'launching', 'launched');
      await logAction(db, req.user.id, 'campaign.launched', { briefId: brief.id });
      res.json({ launched: assets.map((a) => a.channel ?? a.kind) });
    } catch (err) {
      await db.query("UPDATE briefs SET status = 'drafting' WHERE id = $1 AND status = 'launching'", [brief.id]);
      throw err;
    }
  });

  return router;
}
