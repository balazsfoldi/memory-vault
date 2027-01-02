CREATE TABLE vapid(id INTEGER PRIMARY KEY CHECK(id=1),pub TEXT NOT NULL,priv TEXT NOT NULL);
CREATE TABLE subscriptions(endpoint TEXT PRIMARY KEY,user TEXT REFERENCES users(id),keys TEXT NOT NULL);
CREATE TABLE deliveries(endpoint TEXT REFERENCES subscriptions(endpoint) ON DELETE CASCADE,collection TEXT REFERENCES collections(id) ON DELETE CASCADE,occurrence TEXT,PRIMARY KEY(endpoint,collection,occurrence));
PRAGMA user_version=10;
