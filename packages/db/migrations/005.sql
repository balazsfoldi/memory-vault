CREATE TABLE media(id TEXT PRIMARY KEY, uploader TEXT REFERENCES users(id), collection TEXT REFERENCES collections(id), memory TEXT REFERENCES memories(id) ON DELETE CASCADE, mime TEXT NOT NULL, sha TEXT NOT NULL, created INTEGER NOT NULL);
CREATE INDEX media_memory ON media(memory);
CREATE TABLE cleanup(id TEXT PRIMARY KEY);
CREATE TRIGGER remove_media AFTER DELETE ON media BEGIN INSERT OR IGNORE INTO cleanup VALUES(old.id); END;
CREATE TRIGGER drop_search AFTER DELETE ON memories BEGIN DELETE FROM memories_fts WHERE rowid=old.rowid; END;
PRAGMA user_version=5;
