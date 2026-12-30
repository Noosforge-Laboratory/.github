# Noosforge organization files and website

**English** · [Tiếng Việt](README.vi.md)

![The Noosforge website](site/docs/home.jpg)

| Path | What it is |
|---|---|
| `profile/` | The organization page on GitHub |
| `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `.github/` | Defaults for every Noosforge repository |
| `README_TEMPLATE.md`, `README_TEMPLATE.vi.md` | The README layout for every project |
| `tools/check_readme.py` | Checks a README against the template |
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

## Projects

| Repository | What it is |
|---|---|
| [noosguard](https://github.com/Noosforge-Laboratory/noosguard) | Stops payment fraud before the money moves |
| [noosync](https://github.com/Noosforge-Laboratory/noosync) | Pairs your own computers and moves files between them |
| [noosbridge](https://github.com/Noosforge-Laboratory/noosbridge) | Which customers are affected when a partner changes or stops an API |
| [nooscompute](https://github.com/Noosforge-Laboratory/nooscompute) | GPUs from Kaggle, Colab and your own machine in one place |
| [amazoo](https://github.com/Noosforge-Laboratory/amazoo) | Demo store where NoosGuard is tried out |
| [nooshome](https://github.com/Noosforge-Laboratory/nooshome) | Home network and server console, and the members' portal |
| [noosforge-ci](https://github.com/Noosforge-Laboratory/noosforge-ci) | Self-hosted CI check bot |
| [noosmouse](https://github.com/Noosforge-Laboratory/noosmouse) | Controls the mouse from the keyboard on Windows and Linux (GNOME) |

## License

[Apache-2.0](LICENSE). Fonts in `site/` are under the SIL Open Font License 1.1.
