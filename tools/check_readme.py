#!/usr/bin/env python3
"""Check a repository's README.md and README.vi.md against README_TEMPLATE.md. Python 3.9+, no packages.

  python3 tools/check_readme.py PATH_TO_REPO [--online]

--online also opens every web link. Links to private repositories answer 404 and are reported."""
import pathlib
import re
import sys
import urllib.error
import urllib.parse
import urllib.request

SECTIONS = {
    "README.md": ["Features", "Architecture", "Install", "Usage", "Limits", "Documentation", "Contributing", "Security", "License"],
    "README.vi.md": ["Tính năng", "Kiến trúc", "Cài đặt", "Cách dùng", "Giới hạn", "Tài liệu", "Đóng góp", "Bảo mật", "Giấy phép"],
}
SWITCH = {"README.md": '<a href="README.vi.md">', "README.vi.md": '<a href="README.md">'}
STATUS = {"README.md": "> **Status:**", "README.vi.md": "> **Trạng thái:**"}
FENCE = re.compile(r"^(```|~~~).*?^\1[ \t]*$", re.M | re.S)


def headings(text):
    text = re.sub(r"<h([1-6])\b[^>]*>(.*?)</h\1>", lambda m: "\n" + "#" * int(m[1]) + " " + m[2].strip() + "\n", text, flags=re.S)
    return [(len(m[1]), m[2].strip()) for m in re.finditer(r"^(#{1,6}) +(.+?) *#*$", text, re.M)]


def anchor(title):
    """The anchor GitHub makes for a heading."""
    title = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", title).lower()
    return re.sub(r"[^\w\- ]", "", title).replace(" ", "-")


def commands(text):
    """Code blocks without comments and spacing, so both languages must give the same commands."""
    blocks = []
    for m in FENCE.finditer(text):
        if m[0].startswith("```mermaid"):                               # labels are translated
            continue
        lines = (re.sub(r"(^|\s)#.*", "", line).strip() for line in m[0].splitlines()[1:-1])
        blocks.append([line for line in lines if line])
    return blocks


def links(text):
    """(is image, alt text or None, target) for Markdown and HTML links outside code."""
    for m in re.finditer(r"(!?)\[((?:[^\[\]]|\[[^\]]*\]\([^)]*\))*)\]\(\s*<?([^)\s>]+)", text):
        yield bool(m[1]), m[2], m[3]
        for n in re.finditer(r"!\[([^\]]*)\]\(([^)\s]+)", m[2]):
            yield True, n[1], n[2]
    for m in re.finditer(r"<(img|a)\b([^>]*)>", text, re.S):
        a = dict(re.findall(r'(\w+)="([^"]*)"', m[2]))
        target = a.get("src" if m[1] == "img" else "href")
        if target:
            yield m[1] == "img", a.get("alt"), target


def opens(url):
    try:
        request = urllib.request.Request(url, headers={"User-Agent": "readme-check"})
        with urllib.request.urlopen(request, timeout=15):
            return None
    except urllib.error.HTTPError as e:
        return None if e.code in (403, 429) else f"HTTP {e.code}"       # the site refuses scripts, the page may be fine
    except (OSError, ValueError) as e:
        return type(e).__name__


def check(repo, online=False):
    repo, problems, seen = pathlib.Path(repo).resolve(), [], {}
    for name, wanted in SECTIONS.items():
        def bad(message):
            problems.append(f"{name}: {message}")
        if not (repo / name).is_file():
            bad("missing")
            continue
        raw = (repo / name).read_text(encoding="utf-8")
        text = re.sub(r"`[^`\n]*`", "", FENCE.sub("", raw))
        heads = headings(FENCE.sub("", raw))
        tops = [t for level, t in heads if level == 1]
        if len(tops) != 1:
            bad(f"needs exactly one title (h1), has {len(tops)}")
        for what, line in (("language switch", SWITCH[name]), ("status line", STATUS[name])):
            if line not in raw:
                bad(f"no {what}: {line}")
        second = [t for level, t in heads if level == 2]
        for s in wanted:
            if s not in second:
                bad(f"no section '## {s}'")
        if [t for t in second if t in wanted] != [s for s in wanted if s in second]:
            bad("sections are not in the order of the template")
        images = []
        for image, alt, target in links(text):
            url = urllib.parse.urlsplit(target)
            if image:
                images.append(bool(url.scheme))
                if alt is None:
                    bad(f"image without alt text: {target}")
            if url.scheme or target.startswith("//"):
                error = opens(target) if online and url.scheme in ("http", "https") else None
                if error:
                    bad(f"link does not open ({error}): {target}")
                continue
            if not url.path:
                if urllib.parse.unquote(url.fragment) not in {anchor(t) for _, t in heads} and f'id="{url.fragment}"' not in raw:
                    bad(f"no heading for link: {target}")
                continue
            path = (repo / urllib.parse.unquote(url.path)).resolve()
            if repo in path.parents or path == repo:
                if not path.exists():
                    bad(f"file not found: {target}")
            elif not target.startswith("../../"):                       # ../../releases and the like are GitHub pages
                bad(f"link leaves the repository: {target}")
        seen[name] = ([level for level, _ in heads], sorted(images), commands(raw))
    if len(seen) == 2:
        for what, a, b in zip(("headings", "images", "commands"), *seen.values()):
            if a != b:
                problems.append(f"both files: the {what} differ between English and Vietnamese")
    if not list(repo.glob("LICENSE*")):
        problems.append("LICENSE: missing")
    return problems


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if a != "--online"]
    if len(args) != 1 or args[0].startswith("-"):
        sys.exit(__doc__)
    if not pathlib.Path(args[0]).is_dir():
        sys.exit(f"Not a folder: {args[0]}")
    found = check(args[0], "--online" in sys.argv)
    print("\n".join(found) or "OK")
    sys.exit(bool(found))
