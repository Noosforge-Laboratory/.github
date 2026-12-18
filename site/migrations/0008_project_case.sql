-- A project page as a full write-up: screenshots, how it is built, and who works on it.
ALTER TABLE projects ADD COLUMN gallery TEXT NOT NULL DEFAULT '[]';
ALTER TABLE projects ADD COLUMN process_vi TEXT NOT NULL DEFAULT '';
ALTER TABLE projects ADD COLUMN process_en TEXT NOT NULL DEFAULT '';
ALTER TABLE projects ADD COLUMN status TEXT NOT NULL DEFAULT '';
ALTER TABLE projects ADD COLUMN stack TEXT NOT NULL DEFAULT '';
CREATE TABLE project_members (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  member_id INTEGER NOT NULL REFERENCES members(github_id) ON DELETE CASCADE,
  role_vi TEXT NOT NULL DEFAULT '', role_en TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 100,
  PRIMARY KEY (project_id, member_id)
);
