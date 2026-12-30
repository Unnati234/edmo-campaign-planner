CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('marketing', 'advisor'))
);

CREATE TABLE IF NOT EXISTS briefs (
  id SERIAL PRIMARY KEY,
  event_type TEXT NOT NULL,
  program TEXT NOT NULL,
  title TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  audience TEXT NOT NULL,
  registration_goal INTEGER NOT NULL CHECK (registration_goal > 0),
  paid_budget NUMERIC NOT NULL CHECK (paid_budget >= 0),
  status TEXT NOT NULL DEFAULT 'draft',
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS campaign_options (
  id SERIAL PRIMARY KEY,
  brief_id INTEGER NOT NULL REFERENCES briefs(id) ON DELETE CASCADE,
  channel TEXT NOT NULL,
  audience TEXT NOT NULL,
  reason TEXT NOT NULL,
  budget NUMERIC NOT NULL CHECK (budget >= 0),
  cost_per_registration NUMERIC NOT NULL CHECK (cost_per_registration >= 0),
  selected BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS assets (
  id SERIAL PRIMARY KEY,
  brief_id INTEGER NOT NULL REFERENCES briefs(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('ad', 'landing_page', 'form')),
  channel TEXT,
  content JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved'))
);

CREATE TABLE IF NOT EXISTS launches (
  id SERIAL PRIMARY KEY,
  brief_id INTEGER NOT NULL UNIQUE REFERENCES briefs(id) ON DELETE CASCADE,
  launched_by INTEGER NOT NULL REFERENCES users(id),
  launched_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  action TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Small upgrades for databases created by an earlier version
ALTER TABLE briefs ALTER COLUMN starts_at TYPE TEXT;
ALTER TABLE assets ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 0;
