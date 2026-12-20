CREATE TABLE IF NOT EXISTS venues (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT    NOT NULL,
  type        TEXT    NOT NULL,
  city        TEXT    NOT NULL,
  price       INTEGER NOT NULL CHECK (price > 0),
  rating      REAL    NOT NULL DEFAULT 0,
  capacity    TEXT    NOT NULL DEFAULT 'Standard',
  icon        TEXT,
  color       TEXT,
  description TEXT    NOT NULL DEFAULT ''
);

-- Players and admins are identified by their Firebase uid (a string).
CREATE TABLE IF NOT EXISTS users (
  uid        TEXT PRIMARY KEY,
  email      TEXT,
  name       TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS bookings (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_uid   TEXT    NOT NULL REFERENCES users(uid)  ON DELETE CASCADE,
  venue_id   INTEGER NOT NULL REFERENCES venues(id)  ON DELETE CASCADE,
  date       TEXT    NOT NULL CHECK (date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  hour       INTEGER NOT NULL CHECK (hour BETWEEN 8 AND 23),
  price      INTEGER NOT NULL CHECK (price > 0),   -- price at booking time (revenue stays correct if the venue price changes)
  status     TEXT    NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  notes      TEXT    NOT NULL DEFAULT '',
  created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Prevents double booking inside the database itself: only ONE confirmed booking
-- per venue/date/hour. Cancelled bookings do not count, so cancelling frees the slot.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_confirmed_slot
  ON bookings (venue_id, date, hour) WHERE status = 'confirmed';
CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings (user_uid);
