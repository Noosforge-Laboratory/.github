-- What a member studies, and a GitHub account for people added by hand (synced members keep theirs in login).
ALTER TABLE members ADD COLUMN github TEXT NOT NULL DEFAULT '';
ALTER TABLE members ADD COLUMN major_vi TEXT NOT NULL DEFAULT '';
ALTER TABLE members ADD COLUMN major_en TEXT NOT NULL DEFAULT '';
ALTER TABLE members ADD COLUMN school_vi TEXT NOT NULL DEFAULT '';
ALTER TABLE members ADD COLUMN school_en TEXT NOT NULL DEFAULT '';
ALTER TABLE members ADD COLUMN class_of TEXT NOT NULL DEFAULT '';
