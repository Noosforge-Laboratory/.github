CREATE TABLE users (
  id INTEGER PRIMARY KEY,              -- GitHub user id
  login TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  avatar TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL CHECK (role IN ('admin','member')),
  last_login_at TEXT NOT NULL
);
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);
CREATE TABLE posts (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title_vi TEXT NOT NULL DEFAULT '', title_en TEXT NOT NULL DEFAULT '',
  excerpt_vi TEXT NOT NULL DEFAULT '', excerpt_en TEXT NOT NULL DEFAULT '',
  body_vi TEXT NOT NULL DEFAULT '', body_en TEXT NOT NULL DEFAULT '',
  cover TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','review','published')),
  author_id INTEGER NOT NULL REFERENCES users(id),
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, published_at TEXT
);
CREATE INDEX posts_public ON posts(status, published_at DESC);
CREATE TABLE members (
  github_id INTEGER PRIMARY KEY,
  login TEXT NOT NULL, avatar TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL DEFAULT '',
  role_vi TEXT NOT NULL DEFAULT '', role_en TEXT NOT NULL DEFAULT '',
  bio_vi TEXT NOT NULL DEFAULT '', bio_en TEXT NOT NULL DEFAULT '',
  link TEXT NOT NULL DEFAULT '',
  visible INTEGER NOT NULL DEFAULT 0,   -- hidden until an admin shows them
  in_org INTEGER NOT NULL DEFAULT 1,
  position INTEGER NOT NULL DEFAULT 100
);
CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  summary_vi TEXT NOT NULL DEFAULT '', summary_en TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '', repo TEXT NOT NULL DEFAULT '', site TEXT NOT NULL DEFAULT '',
  visible INTEGER NOT NULL DEFAULT 1,
  position INTEGER NOT NULL DEFAULT 100
);
CREATE TABLE media (
  id TEXT PRIMARY KEY, type TEXT NOT NULL, size INTEGER NOT NULL, data BLOB NOT NULL,
  user_id INTEGER NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL,
  user_id INTEGER, login TEXT NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL DEFAULT ''
);
