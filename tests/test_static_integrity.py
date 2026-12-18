import json
import pathlib
import re
import unittest
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parent.parent


class StaticIntegrityTests(unittest.TestCase):
    def test_required_project_files_exist(self):
        required = [
            "SPEC.md",
            "SPEC-meal-plan.md",
            "README.md",
            "index.html",
            "manifest.webmanifest",
            "sw.js",
            "assets/icon.svg",
            "css/tokens.css",
            "css/app.css",
            "js/main.js",
            "js/core/schema.js",
            "js/core/storage.js",
            "js/core/workout-helpers.js",
            "js/core/meal-helpers.js",
            "js/core/analytics.js",
            "js/core/coach-sync.js",
            "js/ui/today-view.js",
            "js/ui/meals-view.js",
            "js/ui/workout-view.js",
            "js/ui/trends-view.js",
            "js/ui/coach-view.js",
            "docs/intent/gym-nutrition-coach.md",
            "docs/coaching-prompt.md",
            "tests/runner.html",
            "tests/core.test.js",
        ]
        for rel in required:
            self.assertTrue((ROOT / rel).is_file(), f"Missing required file: {rel}")

    def test_manifest_valid_and_github_pages_safe(self):
        data = json.loads((ROOT / "manifest.webmanifest").read_text(encoding="utf-8"))
        self.assertIn("name", data)
        self.assertTrue(
            str(data.get("start_url", "")).startswith("./"),
            "start_url must be relative (./) for GitHub Pages subpath compatibility",
        )
        self.assertTrue(
            str(data.get("scope", "")).startswith("./"),
            "scope must be relative (./) for GitHub Pages subpath compatibility",
        )
        for icon in data.get("icons", []):
            src = icon.get("src", "")
            self.assertTrue(src.startswith("./"), f"Icon path must be relative: {src}")
            self.assertTrue((ROOT / src.lstrip("./")).is_file(), f"Missing icon file: {src}")

    def test_service_worker_precache_assets_all_exist(self):
        text = (ROOT / "sw.js").read_text(encoding="utf-8")
        self.assertNotIn("'/index.html'", text, "Use relative './index.html' for GitHub Pages")
        assets = re.findall(r"'\./([^']*)'", text)
        self.assertGreater(len(assets), 5, "Expected PRECACHE_ASSETS entries in sw.js")
        for rel in assets:
            if rel == "":
                continue
            self.assertTrue((ROOT / rel).is_file(), f"Service worker precache asset missing: ./{rel}")

    def test_svg_icons_are_valid_xml(self):
        for svg_file in (ROOT / "assets").glob("*.svg"):
            content = svg_file.read_text(encoding="utf-8")
            root = ET.fromstring(content)
            self.assertTrue(root.tag.endswith("svg"), f"Invalid SVG root in {svg_file.name}")

    def test_js_relative_imports_resolve(self):
        import_re = re.compile(r"""from\s+['"](\.[^'"]+)['"]""")
        for js_file in list((ROOT / "js").rglob("*.js")) + [ROOT / "tests/core.test.js"]:
            content = js_file.read_text(encoding="utf-8")
            for rel in import_re.findall(content):
                target = (js_file.parent / rel).resolve()
                self.assertTrue(target.is_file(), f"Broken import '{rel}' in {js_file.relative_to(ROOT)}")


if __name__ == "__main__":
    unittest.main()
