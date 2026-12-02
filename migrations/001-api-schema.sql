-- Run before deploying an API version that expects this schema.
-- This transaction does not modify existing application records.
BEGIN;

CREATE TABLE IF NOT EXISTS sedes (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  codigo TEXT NOT NULL UNIQUE,
  estado TEXT NOT NULL DEFAULT 'activa',
  direccion TEXT,
  telefono TEXT,
  email TEXT,
  logo TEXT,
  imagen_principal TEXT,
  descripcion TEXT,
  fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS app_data (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  sede_id TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS registration_documents (
  request_id TEXT NOT NULL,
  sede_id TEXT NOT NULL REFERENCES sedes(id),
  kind TEXT NOT NULL,
  mime TEXT NOT NULL,
  content BYTEA NOT NULL,
  PRIMARY KEY (request_id, kind)
);

CREATE TABLE IF NOT EXISTS academy_news (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, summary TEXT NOT NULL,
  image TEXT NOT NULL, instagram TEXT NOT NULL, featured BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS parent_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), email TEXT NOT NULL UNIQUE, full_name TEXT NOT NULL,
  password_hash TEXT, status TEXT NOT NULL DEFAULT 'pendiente', activation_code_hash TEXT,
  activation_expires_at TIMESTAMPTZ, failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ, last_login_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS parent_athletes (
  parent_id UUID NOT NULL REFERENCES parent_accounts(id) ON DELETE CASCADE,
  athlete_id TEXT NOT NULL, sede_id TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (parent_id, athlete_id, sede_id)
);

CREATE TABLE IF NOT EXISTS parent_sessions (
  token_hash TEXT PRIMARY KEY, parent_id UUID NOT NULL REFERENCES parent_accounts(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS staff_sessions (
  token_hash TEXT PRIMARY KEY, sede_id TEXT NOT NULL, expires_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS trial_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  representative_name TEXT NOT NULL,
  athlete_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  sede_id TEXT NOT NULL,
  preferred_date DATE NOT NULL,
  preferred_time_slot TEXT NOT NULL, -- '16:30' or '17:00'
  age_category TEXT NOT NULL, -- 'U4_U6' or 'U8_U12'
  status TEXT NOT NULL DEFAULT 'pendiente', -- 'pendiente', 'confirmada', 'cancelada'
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE trial_requests ADD COLUMN IF NOT EXISTS athlete_age INTEGER;

ALTER TABLE trial_requests ADD COLUMN IF NOT EXISTS category TEXT;

ALTER TABLE trial_requests ADD COLUMN IF NOT EXISTS test_date DATE;

ALTER TABLE trial_requests ADD COLUMN IF NOT EXISTS test_time TEXT;

ALTER TABLE trial_requests ADD COLUMN IF NOT EXISTS registration_code TEXT;

CREATE INDEX IF NOT EXISTS idx_trial_requests_sede_id ON trial_requests(sede_id);

CREATE INDEX IF NOT EXISTS idx_trial_requests_date ON trial_requests(preferred_date);

CREATE INDEX IF NOT EXISTS idx_trial_requests_status ON trial_requests(status);

CREATE UNIQUE INDEX IF NOT EXISTS uq_trial_requests_registration_code ON trial_requests(registration_code) WHERE registration_code IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_trial_requests_athlete_date_sede ON trial_requests (LOWER(TRIM(athlete_name)), sede_id, preferred_date);

ALTER TABLE app_data ADD COLUMN IF NOT EXISTS sede_id TEXT;

CREATE INDEX IF NOT EXISTS idx_app_data_sede_id ON app_data(sede_id);

ALTER TABLE staff_sessions ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'admin';

CREATE TABLE IF NOT EXISTS staff_credentials (
  username TEXT NOT NULL,
  sede_id TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  PRIMARY KEY (username, sede_id)
);

COMMIT;
