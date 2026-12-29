-- All timestamps are Unix seconds. Payloads and push credentials are sealed by the Worker.
CREATE TABLE IF NOT EXISTS owner (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  login_digest TEXT NOT NULL,
  created INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  digest TEXT PRIMARY KEY,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires);
CREATE TABLE IF NOT EXISTS limits (
  label TEXT PRIMARY KEY,
  uses INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS limit_expiry ON limits(expires);
CREATE TABLE IF NOT EXISTS wechat (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  active_key TEXT,
  confirmed INTEGER,
  pending_key TEXT,
  proof TEXT,
  expiry INTEGER NOT NULL DEFAULT 0,
  failures INTEGER NOT NULL DEFAULT 0,
  sent INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO wechat(id) VALUES(1);
-- One owner-requested, fixed-text delivery check per verified binding per retention period.
CREATE TABLE IF NOT EXISTS notification_check (
  binding INTEGER PRIMARY KEY,
  requested INTEGER NOT NULL,
  state TEXT NOT NULL DEFAULT 'requested'
    CHECK (state IN ('requested','sending','queued','confirmed','failed','uncertain','cancelled')),
  signal TEXT,
  receipt TEXT,
  checked INTEGER NOT NULL DEFAULT 0,
  updated INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS rfq (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  reference TEXT NOT NULL UNIQUE,
  request_key TEXT NOT NULL UNIQUE,
  fingerprint TEXT NOT NULL,
  received INTEGER NOT NULL,
  details TEXT NOT NULL,
  items INTEGER NOT NULL CHECK (items BETWEEN 1 AND 100),
  state TEXT NOT NULL DEFAULT 'new' CHECK (state IN ('new','following','quoted','closed')),
  notification TEXT NOT NULL DEFAULT 'waiting'
      CHECK (notification IN ('waiting','sending','queued','confirmed','deferred','failed','uncertain')),
  attempts INTEGER NOT NULL DEFAULT 0,
  next_try INTEGER NOT NULL DEFAULT 0,
  receipt TEXT,
  signal TEXT,
  sent_at INTEGER,
  checked INTEGER NOT NULL DEFAULT 0,
  consent_version TEXT NOT NULL,
  test INTEGER NOT NULL DEFAULT 0 CHECK (test IN (0,1))
);
CREATE INDEX IF NOT EXISTS rfq_recent ON rfq(received);
CREATE INDEX IF NOT EXISTS rfq_dedupe ON rfq(fingerprint,received);
CREATE INDEX IF NOT EXISTS rfq_delivery ON rfq(notification,next_try);
CREATE INDEX IF NOT EXISTS rfq_followup ON rfq(state,seq);
