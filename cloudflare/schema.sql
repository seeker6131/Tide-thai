-- เช็คน้ำ เช็คลม: Cloudflare D1 schema. Every app record (post, spot, comment...) is one row of docs,
-- shaped like the old Firestore documents so the app code stays the same.
CREATE TABLE IF NOT EXISTS docs (
  col TEXT NOT NULL,
  id TEXT NOT NULL,
  uid TEXT,
  t INTEGER NOT NULL,
  data TEXT NOT NULL,
  PRIMARY KEY (col, id)
);
CREATE INDEX IF NOT EXISTS docs_col_t ON docs (col, t);
CREATE INDEX IF NOT EXISTS docs_col_to ON docs (col, json_extract(data, '$.to'));
CREATE INDEX IF NOT EXISTS docs_col_post ON docs (col, json_extract(data, '$.post'));
-- photos are kept apart from the records so a list of posts stays small; served at /img/<key>
CREATE TABLE IF NOT EXISTS imgs (k TEXT PRIMARY KEY, mime TEXT NOT NULL, b64 TEXT NOT NULL, t INTEGER NOT NULL);
-- one row per device: the device keeps a random key, the server keeps only its hash
CREATE TABLE IF NOT EXISTS users (uid TEXT PRIMARY KEY, kh TEXT NOT NULL, t INTEGER NOT NULL);
-- web push subscriptions
CREATE TABLE IF NOT EXISTS subs (endpoint TEXT PRIMARY KEY, uid TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, posts INTEGER NOT NULL DEFAULT 1, t INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS subs_uid ON subs (uid);
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
-- taps on shop links (Shopee items, shop buttons): one row per link and device; n = taps
CREATE TABLE IF NOT EXISTS hits (k TEXT NOT NULL, uid TEXT NOT NULL, n INTEGER NOT NULL, t INTEGER NOT NULL, t0 INTEGER NOT NULL, PRIMARY KEY (k, uid));
