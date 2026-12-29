-- HM Creatife Studio — Image-to-Video PostgreSQL Schema
-- Tracks users, credit balances, generation jobs, ledger entries, and webhook idempotency.

CREATE TABLE IF NOT EXISTS users (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email           TEXT UNIQUE NOT NULL,
  display_name    TEXT NOT NULL,
  role            TEXT NOT NULL DEFAULT 'creator' CHECK (role IN ('creator', 'owner', 'admin')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS credits (
  user_id         UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  balance         INTEGER NOT NULL DEFAULT 20 CHECK (balance >= 0),
  lifetime_used   INTEGER NOT NULL DEFAULT 0 CHECK (lifetime_used >= 0),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS jobs (
  id                  TEXT PRIMARY KEY,
  user_id             UUID REFERENCES users(id) ON DELETE SET NULL,
  client_id           TEXT NOT NULL,
  provider            TEXT NOT NULL CHECK (provider IN ('mock', 'gemini-omni', 'runway', 'kling')),
  provider_job_id     TEXT,
  status              TEXT NOT NULL CHECK (status IN ('queued', 'processing', 'completed', 'failed')),
  stage               TEXT NOT NULL DEFAULT 'Menunggu antrean',
  progress            INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  attempts            INTEGER NOT NULL DEFAULT 0,
  max_attempts        INTEGER NOT NULL DEFAULT 3,
  source_image_key    TEXT NOT NULL,
  source_image_url    TEXT NOT NULL,
  prompt              TEXT NOT NULL,
  preset              TEXT NOT NULL CHECK (preset IN ('cinematic', 'subtle', 'action', 'anime')),
  camera_motion       TEXT NOT NULL CHECK (camera_motion IN ('static', 'zoom-in', 'zoom-out', 'pan-left', 'pan-right', 'orbit', 'dolly')),
  duration_sec        INTEGER NOT NULL CHECK (duration_sec IN (5, 10)),
  aspect_ratio        TEXT NOT NULL CHECK (aspect_ratio IN ('16:9', '9:16', '1:1')),
  motion_strength     INTEGER NOT NULL CHECK (motion_strength BETWEEN 1 AND 10),
  audio_enabled       BOOLEAN NOT NULL DEFAULT FALSE,
  credits_charged     INTEGER NOT NULL DEFAULT 1 CHECK (credits_charged >= 0),
  output_video_key    TEXT,
  output_video_url    TEXT,
  thumbnail_url       TEXT,
  error_message       TEXT,
  ai_generated_label  TEXT NOT NULL DEFAULT 'AI-generated · HM Creatife Studio',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at        TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_jobs_user_created ON jobs (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_client_created ON jobs (client_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs (status);

CREATE TABLE IF NOT EXISTS credit_transactions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id          TEXT REFERENCES jobs(id) ON DELETE SET NULL,
  delta           INTEGER NOT NULL,
  reason          TEXT NOT NULL CHECK (reason IN ('grant', 'reserve', 'refund', 'purchase')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_credit_tx_user_created ON credit_transactions (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS webhook_events (
  event_id        TEXT PRIMARY KEY,
  job_id          TEXT REFERENCES jobs(id) ON DELETE CASCADE,
  provider        TEXT NOT NULL,
  status          TEXT NOT NULL,
  payload_json    JSONB NOT NULL,
  received_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
