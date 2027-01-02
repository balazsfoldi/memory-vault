CREATE TABLE favorites(user TEXT NOT NULL REFERENCES users(id),memory TEXT NOT NULL REFERENCES memories(id) ON DELETE CASCADE,PRIMARY KEY(user,memory));
PRAGMA user_version=11;
