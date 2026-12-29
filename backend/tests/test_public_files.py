"""Проверки разрешённой раздачи; перед запуском соберите frontend."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app import app  # noqa: E402


class PublicFilesTest(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()

    def test_public_page_assets_and_health(self):
        for path in ("/", "/static/style.css", "/static/dist/main.js"):
            with self.subTest(path=path):
                response = self.client.get(path)
                try:
                    self.assertEqual(response.status_code, 200)
                finally:
                    response.close()
        response = self.client.get("/api/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json(), {"status": "ok"})

    def test_private_and_unknown_paths_are_not_served(self):
        for path in (
            "/static/src/main.ts",
            "/static/tests/mock-auth-server.py",
            "/static/package.json",
            "/static/package-lock.json",
            "/static/tsconfig.json",
            "/static/node_modules/typescript/package.json",
            "/static/.env",
            "/static/dist/main.js.map",
            "/static/dist/.env.js",
            "/static/dist/%2e%2e/src/main.ts",
            "/static/dist/no-such-file.js",
            "/no-such-route",
        ):
            with self.subTest(path=path):
                self.assertEqual(self.client.get(path).status_code, 404)


if __name__ == "__main__":
    unittest.main()
