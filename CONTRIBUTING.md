# Contributing to Noosforge

**English** · [Tiếng Việt](CONTRIBUTING.vi.md)

Noosforge is a place for young people to learn and grow through real projects. You do not need to be an expert, and questions are welcome.

1. **Pick a project** and run it on your computer, following its README.
2. **Open an issue** before a large change, so nobody does the same work twice.
3. **Create a branch**, make your change, and run the project's tests.
4. **Open a pull request** that says what changed, why, and how you checked it. One topic per pull request.
5. A maintainer reviews it. `main` accepts changes only through pull requests with passing checks.

You may use AI tools. Read and understand everything you send: you are responsible for it.

By contributing you agree that your work is published under the project's license.

## Every repository needs

- `README.md` in English and `README.vi.md` in Vietnamese, following [the template](README_TEMPLATE.md)
- Screenshots of the interface, made with demo data
- A `LICENSE` file
- A CI workflow that runs on every pull request
- No passwords, keys or customer data, in files or in history

## Writing a README

- Keep the centered header, the quotes under it and the sections of the template in the same order. Extra sections go between **Usage** and **Limits**. Move long details to `docs/`.
- Use tables for features and architecture, as NoosGuard and NoosPire do. Write short sentences and steps that can be followed right away. Say what does not work or was not tested.
- Badges name the technology and the license, or update themselves. Never type a number of passed tests by hand.
- Versions follow [Semantic Versioning](https://semver.org). Projects with versions keep a `CHANGELOG.md` in the [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) format.
- Check it: `python3 tools/check_readme.py PATH_TO_REPO --online`

The template follows the ideas of [Standard Readme](https://github.com/RichardLitt/standard-readme) and GitHub's [community standards](https://docs.github.com/en/communities).
