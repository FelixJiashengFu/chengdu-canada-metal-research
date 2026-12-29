-- AI assistants. Run once after 0004_customer_creation.sql. New installations use schema.sql.
-- Each assistant is a member without a login code, so everything it writes carries its name.
CREATE TABLE agent (
  member INTEGER PRIMARY KEY,
  digest TEXT NOT NULL UNIQUE,
  level TEXT NOT NULL CHECK (level IN ('read','work')),
  contacts INTEGER NOT NULL DEFAULT 0 CHECK (contacts IN (0,1)),
  created INTEGER NOT NULL,
  expires INTEGER NOT NULL,
  used INTEGER
);
-- Steps an assistant asks for. Nothing happens until a signed-in person agrees.
CREATE TABLE proposal (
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
CREATE INDEX proposal_open ON proposal(state,id);
CREATE INDEX proposal_deal ON proposal(deal);
CREATE UNIQUE INDEX proposal_once ON proposal(mark) WHERE state='open';
-- Notices no longer go through a relay service. A key for it cannot be used any more, so WeChat is bound again.
UPDATE wechat SET active_key=NULL,confirmed=NULL,pending_key=NULL,proof=NULL,expiry=0;
-- The relay had accepted, or probably accepted, these notices. The new program does not use the two states.
UPDATE rfq SET notification='confirmed',signal=NULL,receipt=NULL WHERE notification IN ('queued','uncertain');
