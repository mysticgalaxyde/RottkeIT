CREATE TABLE IF NOT EXISTS requests (
 id TEXT PRIMARY KEY, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '',
 service TEXT NOT NULL, mode TEXT NOT NULL, preferred_date TEXT NOT NULL DEFAULT '',
 description TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','accepted','rejected','completed')),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS requests_status_created ON requests(status,created_at);
