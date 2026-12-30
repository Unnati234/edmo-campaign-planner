import { describe, it, expect } from 'vitest';
import { checkAsset } from '../server/checks.js';
import { templateGenerator } from '../server/generator/template.js';
import { recommend } from '../server/recommend.js';

const google = (headline, description = 'Join us') =>
  ({ kind: 'ad', channel: 'google', content: { headlines: [headline], descriptions: [description] } });

const brief = {
  event_type: 'Information session', program: 'Master of Science in Applied Data Analytics and AI',
  title: 'A very long information session title for prospective graduate students',
  starts_at: '2030-01-14T18:00', audience: 'Working professionals', registration_goal: 100, paid_budget: 4000,
};

describe('step 4 checks', () => {
  it('allows a 30 character Google headline and blocks 31', () => {
    expect(checkAsset(google('a'.repeat(30)))).toEqual([]);
    expect(checkAsset(google('a'.repeat(31)))[0]).toMatch(/limit 30/);
  });
  it('blocks a Google description over 90 characters', () => {
    expect(checkAsset(google('Hi', 'a'.repeat(91)))[0]).toMatch(/limit 90/);
  });
  it.each(['Guaranteed admission', 'You will be admitted', 'Get your dream job', '100% placement'])(
    'blocks the promise "%s"', (text) => {
      expect(checkAsset(google(text)).join()).toMatch(/Promises/);
    });
  it('blocks a form without a required email-consent field', () => {
    const form = { kind: 'form', content: { fields: [{ label: 'Email', type: 'email', required: true }] } };
    expect(checkAsset(form)[0]).toMatch(/consent/);
  });
  it('produces template drafts that pass, even for long names', async () => {
    const channels = ['google', 'meta', 'linkedin', 'retargeting', 'email', 'organic'];
    const wanted = [...channels.map((channel) => ({ kind: 'ad', channel })), { kind: 'landing_page' }, { kind: 'form' }];
    for (const w of wanted) {
      for (let version = 0; version < 3; version++) {
        const content = await templateGenerator.generate({ brief, ...w, version });
        expect(checkAsset({ ...w, content })).toEqual([]);
      }
    }
  });
  it('recommends 4 to 6 options within the paid budget', () => {
    for (const b of [brief, { ...brief, program: 'BA History', audience: 'School leavers', paid_budget: 0 }]) {
      const options = recommend(b);
      expect(options.length).toBeGreaterThanOrEqual(4);
      expect(options.length).toBeLessThanOrEqual(6);
      const paid = options.filter((o) => !['email', 'organic'].includes(o.channel));
      expect(paid.reduce((s, o) => s + o.budget, 0)).toBeLessThanOrEqual(b.paid_budget);
    }
  });
});
