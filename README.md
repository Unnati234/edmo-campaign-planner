# EDMO 360 Campaign Planner

A marketing user turns an event brief into approved, ready-to-launch campaigns for the fictional Connected University. Launch is simulated.

**Live demo:** _add your Render link here_

## Setup (Node.js 22.12 or newer)

    npm install
    npm run dev      # http://localhost:5173
    npm test

No database install or API key is needed. To use hosted Postgres or Gemini, copy `.env.example` to `.env`.

## Demo accounts (fictional)

| Role | Email | Password |
|---|---|---|
| Marketing | marketing@example.edu | marketing123 |
| Admissions advisor | advisor@example.edu | advisor123 |

## Architecture

    React (Vite)
        |  /api, httpOnly cookie
    Express
        |- auth.js            login check, role read from the database
        |- routes/planner.js  state changes and approval gates
        |- checks.js          limits, promise wording, email consent
        |- recommend.js       4 to 6 options from the brief
        |- generator/         one interface: template | Gemini
        |
    PostgreSQL (Neon), or PGlite locally

Campaign states: `draft` -> `generating` -> `drafting` -> `launching` -> `launched`

## Data model

| Table | Holds | Links to |
|---|---|---|
| users | name, email, password hash, role | |
| briefs | the event brief and campaign state | users |
| campaign_options | channel, audience, reason, budget, cost per registration | briefs |
| assets | ads, landing page and form as JSON, approval status | briefs |
| launches | who launched and when | briefs, users |
| audit_logs | user, action, details, time | users |

## Key decisions

- **Rules live on the server.** The UI disables buttons, but the API enforces the same rules.
- **Editing or regenerating removes approval.** Launch also re-runs every check.
- **One update statement moves each state**, so a double click cannot launch twice.
- **Paid budget limits paid channels only.** Email and organic social have their own caps because their reach is limited.
- **The template generator is the default and the fallback** when the LLM call fails.
- **PGlite locally** keeps setup short while using the same SQL as production.

## Cost per registration (USD)

These are planning assumptions, not measured results. Published figures are cost per lead, used here as a stand-in for cost per registration.

| Channel | Used | Basis |
|---|---|---|
| Google Search | 90 | Education cost per lead of $90.02, WordStream 2025, as quoted by [Search Influence](https://www.searchinfluence.com/blog/2026-higher-education-marketing-benchmarks/) |
| Meta | 45 | Assumption, set above the $27.66 average on the same page, which is not clearly education-specific |
| LinkedIn | 150 | Assumption: costlier professional targeting |
| Retargeting | 40 | Assumption: warm audience |
| Email | 8 | Assumption: own list |
| Organic social | 12 | Assumption: content time |

## Limits of this version

- The promise check matches known phrases, so it can miss rewording and can flag harmless uses of "guarantee".
- Only the Google limits come from the assignment; limits for other channels are chosen by me.
- The stretch chat panel is not built.

## What I would build next

1. Replace assumed costs with results from past campaigns.
2. An LLM review of claims alongside the phrase rules.
3. Database transactions for multi-step writes, login rate limiting and versioned migrations.
4. A published landing page that collects real registrations.
5. The plain-language chat panel.

## How AI tools were used

I used Claude to plan the work and to generate the code, tests and this README. _Add what you reviewed, tested and changed yourself._
