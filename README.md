# Noosforge organization files and website

**English** · [Tiếng Việt](README.vi.md)

![The Noosforge website](site/docs/home.jpg)

| Path | What it is |
|---|---|
| `profile/` | The organization page on GitHub |
| `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `.github/` | Defaults for every Noosforge repository |
| `site/` | The public website and its admin console: two Cloudflare Workers sharing one D1 database |

## Run the website

```sh
cd site
npm ci
npm run db:migrate:local
npm run dev          # website, http://localhost:8901
npm run dev:admin    # admin, http://localhost:8902 (sign in at /api/auth/dev, local only)
npm test
```

![The post editor](site/docs/editor.jpg)

Members sign in to the admin console with GitHub. Organization owners are admins; other members write posts and send them for review. Pushing to `main` tests and deploys the site.

## License

[Apache-2.0](LICENSE). Fonts in `site/` are under the SIL Open Font License 1.1.
