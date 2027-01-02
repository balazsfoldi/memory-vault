ALTER TABLE users ADD display_name TEXT NOT NULL DEFAULT '';
CREATE TABLE resets(user TEXT PRIMARY KEY REFERENCES users(id),member TEXT REFERENCES members(id) ON DELETE CASCADE,digest TEXT NOT NULL UNIQUE,expires INTEGER NOT NULL);
CREATE TABLE personal_rules(collection TEXT REFERENCES collections(id) ON DELETE CASCADE,user TEXT REFERENCES users(id),frequency TEXT NOT NULL,day INTEGER NOT NULL,time TEXT NOT NULL,zone TEXT NOT NULL,seen TEXT,PRIMARY KEY(collection,user));
INSERT INTO personal_rules SELECT r.collection,c.owner,r.frequency,r.day,r.time,r.zone,r.seen FROM reminders r JOIN collections c ON r.collection=c.id;
CREATE TRIGGER unsubscribe_member AFTER DELETE ON members BEGIN DELETE FROM personal_rules WHERE collection=old.collection AND user=old.user; END;
PRAGMA user_version=12;
