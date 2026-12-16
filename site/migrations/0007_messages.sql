-- Messages sent through the contact page. `sender` is a salted hash that changes daily, used only to limit abuse.
CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('general','partner','security')),
  name TEXT NOT NULL, email TEXT NOT NULL, org TEXT NOT NULL DEFAULT '', body TEXT NOT NULL,
  lang TEXT NOT NULL, created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','handled')),
  sender TEXT NOT NULL DEFAULT ''
);
CREATE INDEX messages_recent ON messages(created_at DESC);
CREATE INDEX messages_sender ON messages(sender, created_at);
