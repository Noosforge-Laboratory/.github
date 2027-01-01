-- READMEs of the organisation's public repositories, copied from GitHub by the schedule of the admin worker.
-- Nobody edits them here: the repository is the source, and the next run overwrites this table.
CREATE TABLE readmes (
  repo TEXT PRIMARY KEY,
  branch TEXT NOT NULL,
  site TEXT NOT NULL DEFAULT '',
  title_vi TEXT NOT NULL DEFAULT '', title_en TEXT NOT NULL DEFAULT '',
  excerpt_vi TEXT NOT NULL DEFAULT '', excerpt_en TEXT NOT NULL DEFAULT '',
  body_vi TEXT NOT NULL DEFAULT '', body_en TEXT NOT NULL DEFAULT '',   -- Markdown, without the head that became title and excerpt
  len_vi INTEGER NOT NULL DEFAULT 0, len_en INTEGER NOT NULL DEFAULT 0, -- letters to read, without code and addresses
  page_vi TEXT NOT NULL DEFAULT '', page_en TEXT NOT NULL DEFAULT '',   -- HTML of the body, kept by the first visit and emptied when the README changes
  pushed_at TEXT NOT NULL,                                              -- of the repository when it was last read
  updated_at TEXT NOT NULL                                              -- last commit that touched a README
);
