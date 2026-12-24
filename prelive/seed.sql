-- Prelive seed: public, made-up rows only. Never copy live data here (packages/cloudflare/prelive.md, section 6).
-- The marker table exists only in prelive; a reset refuses a database without it.
CREATE TABLE IF NOT EXISTS prelive_marker (since TEXT NOT NULL);
INSERT INTO prelive_marker (since) VALUES (datetime('now'));
INSERT INTO settings (key, value, updated_at) VALUES ('example.limit', '10', 0);
