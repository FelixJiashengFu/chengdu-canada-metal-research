-- Run right after the previous program is live again. See "回退" in README.md.
-- The previous program treats every open session as the owner and checks the login code in the old table.
DELETE FROM sessions WHERE member<>1;
UPDATE owner SET login_digest=(SELECT login_digest FROM member WHERE id=1) WHERE id=1;
