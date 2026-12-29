-- All timestamps are Unix seconds. Payloads and push credentials are sealed by the Worker.
CREATE TABLE IF NOT EXISTS sessions (
  digest TEXT PRIMARY KEY,
  expires INTEGER NOT NULL,
  member INTEGER NOT NULL DEFAULT 1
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
  test INTEGER NOT NULL DEFAULT 0 CHECK (test IN (0,1)),
  mail TEXT NOT NULL DEFAULT 'off' CHECK (mail IN ('off','waiting','sending','sent','failed')),
  mail_note TEXT,
  mail_tries INTEGER NOT NULL DEFAULT 0,
  mail_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS rfq_recent ON rfq(received);
CREATE INDEX IF NOT EXISTS rfq_dedupe ON rfq(fingerprint,received);
CREATE INDEX IF NOT EXISTS rfq_delivery ON rfq(notification,next_try);
CREATE INDEX IF NOT EXISTS rfq_followup ON rfq(state,seq);
CREATE INDEX IF NOT EXISTS rfq_mail ON rfq(mail,mail_at);
-- Keyed digests of the contact in each enquiry, so all enquiries of one person can be removed on request.
CREATE TABLE IF NOT EXISTS rfq_contact (
  tag TEXT NOT NULL,
  reference TEXT NOT NULL,
  PRIMARY KEY (tag,reference)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS rfq_contact_reference ON rfq_contact(reference);

CREATE TABLE IF NOT EXISTS member (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner','staff')),
  login_digest TEXT UNIQUE,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  created INTEGER NOT NULL,
  seen INTEGER
);
CREATE INDEX IF NOT EXISTS session_member ON sessions(member);
-- One-time invitations and passkey challenges. Only digests are stored.
CREATE TABLE IF NOT EXISTS ticket (
  digest TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('join','register','signin')),
  member INTEGER,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ticket_expiry ON ticket(expires);
CREATE TABLE IF NOT EXISTS passkey (
  id TEXT PRIMARY KEY,
  member INTEGER NOT NULL,
  public_key TEXT NOT NULL,
  algorithm INTEGER NOT NULL CHECK (algorithm IN (-7,-257)),
  counter INTEGER NOT NULL DEFAULT 0,
  label TEXT NOT NULL,
  created INTEGER NOT NULL,
  used INTEGER
);
CREATE INDEX IF NOT EXISTS passkey_member ON passkey(member);
-- Names, contacts, notes and line items are sealed. Numbers, stages, dates and totals stay
-- readable so that lists and reports can be calculated in the database.
CREATE TABLE IF NOT EXISTS customer (
  id INTEGER PRIMARY KEY,
  details TEXT NOT NULL,
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  erased INTEGER NOT NULL DEFAULT 0 CHECK (erased IN (0,1))
);
-- Keyed digests of phone, email and WeChat, used to recognise a returning customer.
CREATE TABLE IF NOT EXISTS contact (
  tag TEXT NOT NULL,
  customer INTEGER NOT NULL,
  PRIMARY KEY (tag,customer)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS contact_customer ON contact(customer);
CREATE TABLE IF NOT EXISTS deal (
  id INTEGER PRIMARY KEY,
  number TEXT NOT NULL UNIQUE,
  request_key TEXT UNIQUE,
  customer INTEGER NOT NULL,
  inquiry TEXT UNIQUE,
  source TEXT NOT NULL CHECK (source IN ('web','wechat','phone','visit','referral','other')),
  stage TEXT NOT NULL DEFAULT 'following'
    CHECK (stage IN ('following','quoted','preparing','making','shipping','installing','done','lost')),
  assignee INTEGER,
  due TEXT,
  details TEXT NOT NULL,
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  closed INTEGER,
  version INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS deal_stage ON deal(stage,id);
CREATE INDEX IF NOT EXISTS deal_due ON deal(due);
CREATE INDEX IF NOT EXISTS deal_customer ON deal(customer);
CREATE TABLE IF NOT EXISTS event (
  id INTEGER PRIMARY KEY,
  deal INTEGER NOT NULL,
  member INTEGER NOT NULL,
  at INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('note','stage','quote','payment','edit')),
  body TEXT NOT NULL,
  request_key TEXT UNIQUE
);
CREATE INDEX IF NOT EXISTS event_deal ON event(deal,id);
CREATE TABLE IF NOT EXISTS quote (
  id INTEGER PRIMARY KEY,
  deal INTEGER NOT NULL,
  number TEXT NOT NULL UNIQUE,
  request_key TEXT NOT NULL UNIQUE,
  revision INTEGER NOT NULL,
  state TEXT NOT NULL DEFAULT 'draft' CHECK (state IN ('draft','sent','accepted','declined','void')),
  currency TEXT NOT NULL CHECK (currency IN ('CNY','CAD','USD')),
  total INTEGER NOT NULL CHECK (total>=0),
  valid_until TEXT NOT NULL,
  details TEXT NOT NULL,
  member INTEGER NOT NULL,
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  sent INTEGER,
  decided INTEGER,
  version INTEGER NOT NULL DEFAULT 1,
  UNIQUE (deal,revision)
);
-- A deal has at most one agreed price at any time.
CREATE UNIQUE INDEX IF NOT EXISTS quote_agreed ON quote(deal) WHERE state='accepted';
CREATE INDEX IF NOT EXISTS quote_decided ON quote(state,decided);
CREATE TABLE IF NOT EXISTS payment (
  id INTEGER PRIMARY KEY,
  deal INTEGER NOT NULL,
  request_key TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL CHECK (kind IN ('in','refund')),
  amount INTEGER NOT NULL CHECK (amount>0),
  currency TEXT NOT NULL CHECK (currency IN ('CNY','CAD','USD')),
  paid_on TEXT NOT NULL,
  details TEXT NOT NULL,
  member INTEGER NOT NULL,
  created INTEGER NOT NULL,
  voided INTEGER
);
CREATE INDEX IF NOT EXISTS payment_deal ON payment(deal);
CREATE INDEX IF NOT EXISTS payment_date ON payment(paid_on);
-- Keyed digests of short text fragments, so names can be searched without storing them in clear.
CREATE TABLE IF NOT EXISTS needle (
  tag TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('deal','customer')),
  target INTEGER NOT NULL,
  PRIMARY KEY (tag,kind,target)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS needle_target ON needle(kind,target);
-- Row numbers and job numbers. They only go up, so a deleted number is never given out again.
CREATE TABLE IF NOT EXISTS counter (
  label TEXT PRIMARY KEY,
  value INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS setting (
  name TEXT PRIMARY KEY,
  body TEXT NOT NULL,
  updated INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS audit (
  id INTEGER PRIMARY KEY,
  at INTEGER NOT NULL,
  member INTEGER NOT NULL,
  action TEXT NOT NULL,
  target TEXT
);
CREATE INDEX IF NOT EXISTS audit_time ON audit(at);

-- Attendance is separate from customer and order data. Only the predefined
-- worksite has coordinates. Shifts retain meter readings, never device coordinates.
CREATE TABLE IF NOT EXISTS attendance_site (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK (length(name) BETWEEN 1 AND 60),
  latitude REAL NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude REAL NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  radius INTEGER NOT NULL CHECK (radius BETWEEN 50 AND 2000),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  version INTEGER NOT NULL DEFAULT 1,
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS attendance_shift (
  id INTEGER PRIMARY KEY,
  member INTEGER NOT NULL REFERENCES member(id),
  work_day TEXT NOT NULL,
  clock_in INTEGER NOT NULL,
  in_key TEXT NOT NULL UNIQUE,
  in_site INTEGER NOT NULL REFERENCES attendance_site(id),
  in_name TEXT NOT NULL,
  in_distance INTEGER NOT NULL CHECK (in_distance >= 0),
  in_accuracy INTEGER NOT NULL CHECK (in_accuracy BETWEEN 1 AND 100),
  clock_out INTEGER,
  out_key TEXT UNIQUE,
  out_site INTEGER REFERENCES attendance_site(id),
  out_name TEXT,
  out_distance INTEGER CHECK (out_distance >= 0),
  out_accuracy INTEGER CHECK (out_accuracy BETWEEN 1 AND 100),
  CHECK (
    (clock_out IS NULL AND out_key IS NULL AND out_site IS NULL AND out_name IS NULL
      AND out_distance IS NULL AND out_accuracy IS NULL) OR
    (clock_out IS NOT NULL AND clock_out >= clock_in AND out_key IS NOT NULL AND out_site IS NOT NULL
      AND out_name IS NOT NULL AND out_distance IS NOT NULL AND out_accuracy IS NOT NULL)
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS attendance_one_open ON attendance_shift(member) WHERE clock_out IS NULL;
CREATE INDEX IF NOT EXISTS attendance_by_member ON attendance_shift(member,work_day,id);
CREATE INDEX IF NOT EXISTS attendance_by_day ON attendance_shift(work_day,id);

-- An attendance-only account remains disabled to older business-only Workers.
-- The composite reference also prevents a legacy "restore" from enabling it.
CREATE UNIQUE INDEX IF NOT EXISTS attendance_legacy_guard ON member(id,active);
CREATE TABLE IF NOT EXISTS attendance_staff (
  member INTEGER PRIMARY KEY CHECK (member > 1),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0,1)),
  business_active INTEGER NOT NULL DEFAULT 0 CHECK (business_active=0),
  FOREIGN KEY (member,business_active) REFERENCES member(id,active)
);
CREATE VIEW IF NOT EXISTS attendance_access AS
  SELECT m.id,COALESCE(a.enabled,m.active) AS active,a.member IS NOT NULL AS attendance_only
  FROM member m LEFT JOIN attendance_staff a ON a.member=m.id;

-- Replaying a form after a dropped response must not create a second customer.
-- Only identifiers are stored. The customer's details remain in the customer table.
CREATE TABLE IF NOT EXISTS customer_creation (
  request_key TEXT PRIMARY KEY NOT NULL,
  member INTEGER NOT NULL REFERENCES member(id),
  customer INTEGER NOT NULL UNIQUE REFERENCES customer(id)
);

CREATE TABLE IF NOT EXISTS agent (
  member INTEGER PRIMARY KEY,
  digest TEXT NOT NULL UNIQUE,
  level TEXT NOT NULL CHECK (level IN ('read','work')),
  contacts INTEGER NOT NULL DEFAULT 0 CHECK (contacts IN (0,1)),
  created INTEGER NOT NULL,
  expires INTEGER NOT NULL,
  used INTEGER
);
-- Steps an assistant asks for. Nothing happens until a signed-in person agrees.
CREATE TABLE IF NOT EXISTS proposal (
  id INTEGER PRIMARY KEY,
  member INTEGER NOT NULL,
  deal INTEGER NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('quote-move','deal-move','payment-add')),
  details TEXT NOT NULL,
  mark TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open','done','declined')),
  created INTEGER NOT NULL,
  decided INTEGER,
  decider INTEGER
);
CREATE INDEX IF NOT EXISTS proposal_open ON proposal(state,id);
CREATE INDEX IF NOT EXISTS proposal_deal ON proposal(deal);
CREATE UNIQUE INDEX IF NOT EXISTS proposal_once ON proposal(mark) WHERE state='open';
