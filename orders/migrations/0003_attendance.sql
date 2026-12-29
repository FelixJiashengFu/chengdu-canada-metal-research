-- Apply after 0002_business.sql on an existing installation. Safe to repeat.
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
