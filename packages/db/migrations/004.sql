ALTER TABLE collections ADD revealAt INTEGER;
ALTER TABLE collections ADD endsAt INTEGER;
CREATE VIEW readable AS SELECT * FROM collections WHERE lock_mode='OPEN' AND (revealAt IS NULL OR revealAt<=vault_now());
CREATE TABLE revealed(user TEXT REFERENCES users(id),memory TEXT REFERENCES memories(id) ON DELETE CASCADE,PRIMARY KEY(user,memory));
PRAGMA user_version=4;
