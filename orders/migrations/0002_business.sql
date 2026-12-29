-- Business records for the full console. Run once on an existing database, after a backup.
-- New installations use schema.sql, which already contains all of this.
-- The old owner table stays in place so the previous Worker can still be restored.
CREATE TABLE member (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner','staff')),
  login_digest TEXT UNIQUE,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  created INTEGER NOT NULL,
  seen INTEGER
);
INSERT INTO member(id,name,role,login_digest,created) SELECT 1,'负责人','owner',login_digest,created FROM owner WHERE id=1;
ALTER TABLE sessions ADD COLUMN member INTEGER NOT NULL DEFAULT 1;
CREATE INDEX session_member ON sessions(member);
-- Email copies of new enquiries. Existing enquiries stay 'off', so nothing old is sent out.
ALTER TABLE rfq ADD COLUMN mail TEXT NOT NULL DEFAULT 'off' CHECK (mail IN ('off','waiting','sending','sent','failed'));
ALTER TABLE rfq ADD COLUMN mail_note TEXT;
ALTER TABLE rfq ADD COLUMN mail_tries INTEGER NOT NULL DEFAULT 0;
ALTER TABLE rfq ADD COLUMN mail_at INTEGER NOT NULL DEFAULT 0;
CREATE INDEX rfq_mail ON rfq(mail,mail_at);
-- Keyed digests of the contact in each enquiry, so all enquiries of one person can be removed on request.
CREATE TABLE rfq_contact (
  tag TEXT NOT NULL,
  reference TEXT NOT NULL,
  PRIMARY KEY (tag,reference)
) WITHOUT ROWID;
CREATE INDEX rfq_contact_reference ON rfq_contact(reference);
-- One-time invitations and passkey challenges. Only digests are stored.
CREATE TABLE ticket (
  digest TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('join','register','signin')),
  member INTEGER,
  expires INTEGER NOT NULL
);
CREATE INDEX ticket_expiry ON ticket(expires);
CREATE TABLE passkey (
  id TEXT PRIMARY KEY,
  member INTEGER NOT NULL,
  public_key TEXT NOT NULL,
  algorithm INTEGER NOT NULL CHECK (algorithm IN (-7,-257)),
  counter INTEGER NOT NULL DEFAULT 0,
  label TEXT NOT NULL,
  created INTEGER NOT NULL,
  used INTEGER
);
CREATE INDEX passkey_member ON passkey(member);
-- Names, contacts, notes and line items are sealed. Numbers, stages, dates and totals stay
-- readable so that lists and reports can be calculated in the database.
CREATE TABLE customer (
  id INTEGER PRIMARY KEY,
  details TEXT NOT NULL,
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  erased INTEGER NOT NULL DEFAULT 0 CHECK (erased IN (0,1))
);
-- Keyed digests of phone, email and WeChat, used to recognise a returning customer.
CREATE TABLE contact (
  tag TEXT NOT NULL,
  customer INTEGER NOT NULL,
  PRIMARY KEY (tag,customer)
) WITHOUT ROWID;
CREATE INDEX contact_customer ON contact(customer);
CREATE TABLE deal (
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
CREATE INDEX deal_stage ON deal(stage,id);
CREATE INDEX deal_due ON deal(due);
CREATE INDEX deal_customer ON deal(customer);
CREATE TABLE event (
  id INTEGER PRIMARY KEY,
  deal INTEGER NOT NULL,
  member INTEGER NOT NULL,
  at INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('note','stage','quote','payment','edit')),
  body TEXT NOT NULL,
  request_key TEXT UNIQUE
);
CREATE INDEX event_deal ON event(deal,id);
CREATE TABLE quote (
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
CREATE UNIQUE INDEX quote_agreed ON quote(deal) WHERE state='accepted';
CREATE INDEX quote_decided ON quote(state,decided);
CREATE TABLE payment (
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
CREATE INDEX payment_deal ON payment(deal);
CREATE INDEX payment_date ON payment(paid_on);
-- Keyed digests of short text fragments, so names can be searched without storing them in clear.
CREATE TABLE needle (
  tag TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('deal','customer')),
  target INTEGER NOT NULL,
  PRIMARY KEY (tag,kind,target)
) WITHOUT ROWID;
CREATE INDEX needle_target ON needle(kind,target);
-- Row numbers and job numbers. They only go up, so a deleted number is never given out again.
CREATE TABLE counter (
  label TEXT PRIMARY KEY,
  value INTEGER NOT NULL
);
CREATE TABLE setting (
  name TEXT PRIMARY KEY,
  body TEXT NOT NULL,
  updated INTEGER NOT NULL
);
CREATE TABLE audit (
  id INTEGER PRIMARY KEY,
  at INTEGER NOT NULL,
  member INTEGER NOT NULL,
  action TEXT NOT NULL,
  target TEXT
);
CREATE INDEX audit_time ON audit(at);
