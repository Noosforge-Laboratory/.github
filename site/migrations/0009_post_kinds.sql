-- More than articles: announcements, new products, solutions from members, and news about members.
ALTER TABLE posts ADD COLUMN kind TEXT NOT NULL DEFAULT 'article' CHECK (kind IN ('article','announcement','product','solution','member'));
-- A post can be about one project, and an admin can pin one to the top of the home page.
ALTER TABLE posts ADD COLUMN project_id TEXT NOT NULL DEFAULT '';
ALTER TABLE posts ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0;
CREATE INDEX posts_kind ON posts(kind, status, published_at DESC);
