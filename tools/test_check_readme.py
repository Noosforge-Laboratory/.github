"""python3 tools/test_check_readme.py"""
import pathlib
import shutil
import tempfile
import unittest

from check_readme import check

ROOT = pathlib.Path(__file__).resolve().parent.parent


class Check(unittest.TestCase):
    def setUp(self):
        self.repo = pathlib.Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.repo)
        for source, name in (("README_TEMPLATE.md", "README.md"), ("README_TEMPLATE.vi.md", "README.vi.md"), ("LICENSE", "LICENSE")):
            shutil.copy(ROOT / source, self.repo / name)
        for name in ("path/to/logo.svg", "docs/images/overview.png", "docs/GUIDE.md"):
            (self.repo / name).parent.mkdir(parents=True, exist_ok=True)
            (self.repo / name).touch()

    def edit(self, old, new, name="README.md"):
        text = (self.repo / name).read_text(encoding="utf-8")
        self.assertIn(old, text)
        (self.repo / name).write_text(text.replace(old, new, 1), encoding="utf-8")

    def found(self, words):
        problems = check(self.repo)
        self.assertTrue(any(words in p for p in problems), problems)

    def test_template_passes(self):
        self.assertEqual(check(self.repo), [])

    def test_missing_files(self):
        for name in ("LICENSE", "README.vi.md", "docs/GUIDE.md", "docs/images/overview.png"):
            (self.repo / name).unlink()
            self.found(name)

    def test_section_missing_or_moved(self):
        self.edit("## Limits", "## Notes")
        self.found("no section '## Limits'")
        self.edit("## Notes", "## Security")
        self.found("order")

    def test_languages_must_match(self):
        self.edit("## Usage\n", "## Usage\n\n```sh\nrun --fast   # comment\n```\n")
        self.found("commands differ")
        self.edit("## Cách dùng\n", "## Cách dùng\n\n```sh\nrun --fast   # ghi chú\n```\n", "README.vi.md")
        self.assertEqual(check(self.repo), [])
        self.edit("## Limits", "### Extra\n\n## Limits")
        self.found("headings differ")

    def test_links(self):
        self.edit("The shortest", "[a](#limits) [b](../../releases) `[c](gone.md)` The shortest")
        self.assertEqual(check(self.repo), [])
        self.edit("The shortest", "[d](#nowhere) [![e](gone.png)](LICENSE) The shortest")
        self.found("#nowhere")
        self.found("gone.png")

    def test_image_needs_alt(self):
        self.edit(' alt="Project name"', "")
        self.found("alt text")


if __name__ == "__main__":
    unittest.main()
