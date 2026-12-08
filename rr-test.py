from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlparse, unquote
from collections import Counter

ROOT = Path(__file__).resolve().parent
errors = []
warnings = []
html_files = sorted(ROOT.rglob("*.html"))

SKIP_DIRS = {".git", "node_modules"}

class PageCheck(HTMLParser):
    def __init__(self, page):
        super().__init__()
        self.page = page
        self.refs = []
        self.ids = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)

        if attrs.get("id"):
            self.ids.append(attrs["id"])

        for attr in ("src", "href", "action"):
            value = attrs.get(attr)
            if value:
                self.refs.append(value.strip())

def inside_project(path):
    try:
        path.resolve().relative_to(ROOT)
        return True
    except ValueError:
        return False

print("===== RR WEBSITE TEST =====")
print("HTML files found:", len(html_files))

for page in html_files:
    relative_page = page.relative_to(ROOT)
    checker = PageCheck(page)

    try:
        checker.feed(page.read_text(encoding="utf-8"))
        checker.close()
    except Exception as exc:
        errors.append(f"HTML READ ERROR: {relative_page}: {exc}")
        continue

    duplicates = [
        key for key, count in Counter(checker.ids).items()
        if count > 1
    ]

    for item in duplicates:
        warnings.append(f"DUPLICATE ID: {relative_page}: {item}")

    for ref in checker.refs:
        if not ref or ref.startswith("#") or "{{" in ref or "${" in ref:
            continue

        parsed = urlparse(ref)

        if parsed.scheme or parsed.netloc:
            continue

        if ref.startswith(("data:", "javascript:", "mailto:", "tel:")):
            continue

        target_text = unquote(parsed.path)

        if not target_text:
            continue

        if target_text.startswith("/"):
            target = ROOT / target_text.lstrip("/")
        else:
            target = page.parent / target_text

        if not inside_project(target):
            errors.append(f"OUTSIDE PROJECT: {relative_page}: {ref}")
        elif not target.exists():
            errors.append(f"MISSING FILE: {relative_page}: {ref}")

print()
print("===== WARNINGS =====")
for item in warnings:
    print("⚠️", item)

print()
print("===== ERRORS =====")
for item in errors:
    print("❌", item)

print()
print("Warnings:", len(warnings))
print("Errors:", len(errors))

if errors:
    print("❌ WEBSITE TEST FAILED")
    raise SystemExit(1)

print("✅ WEBSITE LINK TEST PASSED")
