ALTER TABLE collections ADD cover TEXT REFERENCES media(id) ON DELETE SET NULL;
ALTER TABLE collections ADD description TEXT NOT NULL DEFAULT '';
ALTER TABLE collections ADD color TEXT NOT NULL DEFAULT '#245748';
PRAGMA user_version=8;
