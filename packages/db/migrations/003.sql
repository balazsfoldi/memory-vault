ALTER TABLE memories ADD meta TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(meta));
DROP TRIGGER index_insert;
DROP TRIGGER update_search;
DROP TABLE memories_fts;
CREATE VIRTUAL TABLE memories_fts USING fts5(title,body,tokenize='unicode61');
INSERT INTO memories_fts(rowid,title,body) SELECT rowid,json_extract(meta,'$.title'),body FROM memories WHERE deleted IS NULL;
CREATE TRIGGER index_insert AFTER INSERT ON memories WHEN new.deleted IS NULL BEGIN
INSERT INTO memories_fts(rowid,title,body) VALUES(new.rowid,json_extract(new.meta,'$.title'),new.body);
END;
CREATE TRIGGER update_search AFTER UPDATE ON memories BEGIN
DELETE FROM memories_fts WHERE rowid=old.rowid;
INSERT INTO memories_fts(rowid,title,body) SELECT new.rowid,json_extract(new.meta,'$.title'),new.body WHERE new.deleted IS NULL;
END;
PRAGMA user_version=3;
