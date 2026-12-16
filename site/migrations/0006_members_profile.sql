-- Personal details a member chooses to show. Rows with a negative github_id are added by hand, not synced from GitHub.
ALTER TABLE members ADD COLUMN photo TEXT NOT NULL DEFAULT '';
ALTER TABLE members ADD COLUMN email TEXT NOT NULL DEFAULT '';
ALTER TABLE members ADD COLUMN website TEXT NOT NULL DEFAULT '';
ALTER TABLE members ADD COLUMN facebook TEXT NOT NULL DEFAULT '';
ALTER TABLE members ADD COLUMN linkedin TEXT NOT NULL DEFAULT '';
