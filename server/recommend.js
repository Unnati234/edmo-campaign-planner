import { CHANNELS } from './channels.js';

const PROFESSIONAL = /\b(mba|master'?s?|m\.?s\.?|graduate|professionals?|working|executive)\b/i;

// Returns 4 to 6 campaign options for a brief.
export function recommend(brief) {
  const { program, audience, paid_budget: budget, registration_goal: goal, event_type: type } = brief;
  const keys = ['google', 'meta'];
  if (PROFESSIONAL.test(`${program} ${audience}`)) keys.push('linkedin');
  if (budget >= 1000) keys.push('retargeting');
  keys.push('email', 'organic');

  const reasons = {
    google: [`People searching for ${program}`, 'Reaches people who are already looking for this program.'],
    meta: [audience, `Low-cost reach to build awareness of the ${type.toLowerCase()}.`],
    linkedin: [`${audience}, by job title`, 'Job-title targeting fits a career-focused program, at a higher cost per registration.'],
    retargeting: ['Past visitors to program pages', 'Brings back people who showed interest but did not register.'],
    email: ['Opted-in prospective students', 'Cheapest way to reach people who already know the university.'],
    organic: ['Current followers and alumni', `Supports the goal of ${goal} registrations without ad spend.`],
  };

  const totalWeight = keys.reduce((sum, k) => sum + (CHANNELS[k].weight ?? 0), 0);
  return keys.map((channel) => {
    const c = CHANNELS[channel];
    const amount = c.paid
      ? Math.floor((budget * c.weight) / totalWeight)
      : Math.min(c.maxBudget, Math.ceil(goal * 0.2 * c.cpr));
    return { channel, audience: reasons[channel][0], reason: reasons[channel][1], budget: amount, cpr: c.cpr };
  });
}

export function totals(options, goal) {
  const chosen = options.filter((o) => o.selected);
  const paid = chosen.filter((o) => CHANNELS[o.channel].paid).reduce((s, o) => s + Number(o.budget), 0);
  const registrations = chosen.reduce(
    (s, o) => s + Math.floor(Number(o.budget) / Number(o.cost_per_registration)), 0);
  return { paid, registrations, goal };
}
