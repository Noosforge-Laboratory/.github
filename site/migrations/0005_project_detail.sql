-- Per-project detail page: a long Markdown description and an optional demo video.
ALTER TABLE projects ADD COLUMN body_vi TEXT NOT NULL DEFAULT '';
ALTER TABLE projects ADD COLUMN body_en TEXT NOT NULL DEFAULT '';
ALTER TABLE projects ADD COLUMN video TEXT NOT NULL DEFAULT '';
