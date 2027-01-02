ALTER TABLE personal_rules ADD anniversary INTEGER NOT NULL DEFAULT 0;
ALTER TABLE personal_rules ADD skipFilled INTEGER NOT NULL DEFAULT 0;
ALTER TABLE deliveries ADD attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE deliveries ADD retryAt INTEGER;
PRAGMA user_version=13;
