import re
from pathlib import Path

from flask import Flask, abort, jsonify, send_from_directory

FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"
DIST_DIR = FRONTEND_DIR / "dist"
app = Flask(__name__, static_folder=None)


@app.get("/api/health")
def health():
    return jsonify(status="ok")


@app.get("/")
def index():
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.get("/static/style.css")
def stylesheet():
    return send_from_directory(FRONTEND_DIR, "style.css")


@app.get("/static/dist/<path:filename>")
def built_javascript(filename):
    parts = filename.split("/")
    if not filename.endswith(".js") or any(not re.fullmatch(r"[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*", part) for part in parts):
        abort(404)
    try:
        if not (DIST_DIR / filename).resolve().is_relative_to(DIST_DIR.resolve()):
            abort(404)
    except (OSError, RuntimeError):
        abort(404)
    return send_from_directory(DIST_DIR, filename)


if __name__ == "__main__":
    app.run(debug=False)
