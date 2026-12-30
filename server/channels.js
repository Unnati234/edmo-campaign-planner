// Planning assumptions in USD. The sources are listed in the README.
// paid: counts against the brief's paid budget.
// maxBudget: owned channels have a limited reach, so spending more stops helping.
export const CHANNELS = {
  google: { label: 'Google Search', paid: true, cpr: 90, weight: 35 },
  meta: { label: 'Meta (Facebook and Instagram)', paid: true, cpr: 45, weight: 30 },
  linkedin: { label: 'LinkedIn', paid: true, cpr: 150, weight: 20 },
  retargeting: { label: 'Retargeting', paid: true, cpr: 40, weight: 15 },
  email: { label: 'Email', paid: false, cpr: 8, maxBudget: 500 },
  organic: { label: 'Organic social', paid: false, cpr: 12, maxBudget: 600 },
};
