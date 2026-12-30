// Works offline. Every generator exposes: generate({ brief, kind, channel, version })
const fit = (text, max) => {
  if (text.length <= max) return text;
  const cut = text.slice(0, max + 1);
  return cut.slice(0, cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : max).trim();
};

export const formatDate = (local) =>
  new Date(`${local}Z`).toLocaleString('en-US', {
    timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });

function build({ brief, kind, channel, version }) {
  const { program, title, event_type: type, audience } = brief;
  const when = formatDate(brief.starts_at);
  const event = type.toLowerCase();
  const pick = (list) => list[version % list.length];
  const opener = pick([`Explore the ${program}.`, `Curious about the ${program}?`, `Meet the ${program} team.`]);
  const cta = pick(['Save your spot', 'Register free', 'Reserve a seat']);

  if (kind === 'landing_page') {
    return {
      headline: title,
      subheadline: `${opener} Join our ${event} on ${when}.`,
      bullets: [
        `Learn how the ${program} is structured`,
        'Ask questions about admissions and financial aid',
        `Designed for ${audience}`,
      ],
      cta,
    };
  }
  if (kind === 'form') {
    return {
      title: `Register: ${title}`,
      fields: [
        { name: 'full_name', label: 'Full name', type: 'text', required: true },
        { name: 'email', label: 'Email address', type: 'email', required: true },
        { name: 'consent', label: 'I agree to receive email from Connected University about this event and program.', type: 'consent', required: true },
      ],
      submitLabel: cta,
    };
  }

  const ads = {
    google: () => ({
      headlines: [fit(program, 30), pick([`Free ${event}`, `Join our ${event}`, `Live ${event}`]), 'Connected University'].map((h) => fit(h, 30)),
      descriptions: [fit(`${opener} Join our ${event} on ${when}.`, 90), fit(`${cta}. Ask about courses, admissions and financial aid.`, 90)],
    }),
    meta: () => ({ primaryText: fit(`${opener} Join our ${event} on ${when}.`, 125), headline: fit(title, 40) }),
    linkedin: () => ({ introText: fit(`${opener} A ${event} for ${audience}. ${cta}.`, 150), headline: fit(title, 70) }),
    retargeting: () => ({ headline: fit(pick(['Still considering it?', 'Questions left?', 'Take a closer look']), 40), text: fit(`${cta} for our ${event} on ${when}.`, 90) }),
    email: () => ({
      subject: fit(`${pick(['You are invited', 'Join us', 'Save the date'])}: ${title}`, 60),
      body: `Hello,\n\n${opener} Join our ${event} on ${when}.\n\n${cta} using the registration page.\n\nConnected University`,
    }),
    organic: () => ({ post: fit(`${opener} Join our ${event} on ${when}. ${cta}. #ConnectedUniversity`, 280) }),
  };
  return ads[channel]();
}

export const templateGenerator = { name: 'template', generate: async (request) => build(request) };
