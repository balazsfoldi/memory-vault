ALTER TABLE memories ADD version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE memories ADD deleted INTEGER;
CREATE INDEX trash ON memories(deleted);
CREATE TRIGGER update_search AFTER UPDATE ON memories BEGIN
INSERT INTO memories_fts(memories_fts,rowid,body) SELECT 'delete',old.rowid,old.body WHERE old.deleted IS NULL;
INSERT INTO memories_fts(rowid,body) SELECT new.rowid,new.body WHERE new.deleted IS NULL;
END;
PRAGMA user_version=2;
