CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, password TEXT NOT NULL, singleton INTEGER UNIQUE DEFAULT 1 CHECK(singleton=1));
CREATE TABLE sessions(hash TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users(id), expires INTEGER NOT NULL);
CREATE TABLE collections(id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES users(id), title TEXT NOT NULL, type TEXT NOT NULL CHECK(type IN ('JAR','ARCHIVE')), lock_mode TEXT NOT NULL DEFAULT 'OPEN' CHECK(lock_mode='OPEN'));
CREATE UNIQUE INDEX one_archive ON collections(owner) WHERE type='ARCHIVE';
CREATE TABLE memories(id TEXT PRIMARY KEY, collection TEXT NOT NULL REFERENCES collections(id), author TEXT NOT NULL REFERENCES users(id), body TEXT NOT NULL, eventDate TEXT NOT NULL, createdAt TEXT NOT NULL, idem TEXT NOT NULL, UNIQUE(author,idem));
CREATE INDEX timeline ON memories(collection,eventDate,id);
CREATE VIRTUAL TABLE memories_fts USING fts5(body, content='memories',content_rowid='rowid',tokenize='unicode61');
CREATE TRIGGER index_insert AFTER INSERT ON memories BEGIN
INSERT INTO memories_fts(rowid,body) VALUES(new.rowid,new.body);
END;
CREATE TABLE audit(action TEXT NOT NULL, at INTEGER NOT NULL, outcome TEXT NOT NULL);
PRAGMA user_version=1;
