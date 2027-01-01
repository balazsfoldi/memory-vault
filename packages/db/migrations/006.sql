CREATE TABLE reminders(collection TEXT PRIMARY KEY REFERENCES collections(id),frequency TEXT NOT NULL,day INTEGER NOT NULL,time TEXT NOT NULL,zone TEXT NOT NULL,seen TEXT);
PRAGMA user_version=6;
