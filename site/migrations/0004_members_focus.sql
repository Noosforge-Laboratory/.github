-- A short "focus" line per member (what they build / their area), for richer profiles.
ALTER TABLE members ADD COLUMN focus_vi TEXT NOT NULL DEFAULT '';
ALTER TABLE members ADD COLUMN focus_en TEXT NOT NULL DEFAULT '';
