-- Migration 0001: the settings table (principle P1) and its change log (weekly run R7).
-- Every value the owner may change without a deploy is a row here; the code holds its default.
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE settings_changes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  key TEXT NOT NULL,
  old_value TEXT,
  new_value TEXT,
  by TEXT NOT NULL
);
