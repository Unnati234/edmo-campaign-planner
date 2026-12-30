// Step 4 rules. Each check returns a list of problems; an empty list means it passes.
export const LIMITS = {
  google: { headlines: 30, descriptions: 90 }, // required by the brief
  meta: { primaryText: 125, headline: 40 },
  linkedin: { introText: 150, headline: 70 },
  retargeting: { headline: 40, text: 90 },
  email: { subject: 60, body: 1000 },
  organic: { post: 280 },
};

const PROMISES = [
  /guarantee/i,
  /\bassured\s+(admission|placement|job|seat)/i,
  /\byou(['’]ll| will)\s+(be\s+)?(admitted|accepted|hired|get|land|earn)\b/i,
  /\b(get|land)\s+(a\s+|your\s+)?(dream\s+)?(job|promotion|raise)\b/i,
  /\b100%\s*(placement|acceptance|admission|job)/i,
  /\bsecure\s+your\s+(admission|seat|job)\b/i,
  /\b(double|triple)\s+your\s+salary\b/i,
];

const allStrings = (value) =>
  typeof value === 'string' ? [value]
    : value && typeof value === 'object' ? Object.values(value).flatMap(allStrings)
      : [];

export function checkAsset({ kind, channel, content }) {
  const issues = [];
  const strings = allStrings(content);

  if (strings.some((s) => !s.trim())) issues.push('No field can be empty.');
  for (const text of strings) {
    if (PROMISES.some((rule) => rule.test(text))) {
      issues.push(`Promises admission or an outcome: "${text.slice(0, 80)}"`);
    }
  }

  if (kind === 'ad') {
    for (const [field, max] of Object.entries(LIMITS[channel] ?? {})) {
      [content[field] ?? []].flat().forEach((text) => {
        // Count characters, not UTF-16 units, so emoji count once
        const length = [...String(text)].length;
        if (length > max) issues.push(`${field} is ${length} characters (limit ${max}).`);
      });
    }
  }

  if (kind === 'form') {
    const consent = (content.fields ?? []).some(
      (f) => f.type === 'consent' && f.required === true && /e-?mail/i.test(f.label));
    if (!consent) issues.push('The form needs a required email-consent field.');
  }
  return issues;
}

// An edit must keep the same shape as the draft it replaces.
export function sameShape(before, after) {
  if (Array.isArray(before)) {
    return Array.isArray(after) && after.length <= 20 && after.every((item) => sameShape(before[0], item));
  }
  if (before && typeof before === 'object') {
    return !!after && typeof after === 'object' && !Array.isArray(after)
      && Object.keys(before).length === Object.keys(after).length
      && Object.keys(before).every((key) => sameShape(before[key], after[key]));
  }
  return typeof before === typeof after && String(after).length <= 2000;
}
