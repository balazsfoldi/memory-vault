ALTER TABLE collections ADD archived INTEGER NOT NULL DEFAULT 0;
ALTER TABLE collections ADD removed INTEGER;
ALTER TABLE collections ADD startsAt INTEGER;
DROP VIEW readable;
CREATE VIEW readable AS SELECT * FROM collections WHERE removed IS NULL AND lock_mode='OPEN' AND (revealAt IS NULL OR revealAt<=vault_now());
CREATE TABLE drafts(collection TEXT PRIMARY KEY REFERENCES collections(id) ON DELETE CASCADE, body TEXT NOT NULL);
PRAGMA user_version=7;
