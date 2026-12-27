from pathlib import Path

from flask import Flask, jsonify, send_from_directory

FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"
app = Flask(__name__, static_folder=str(FRONTEND_DIR), static_url_path="/static")


@app.get("/api/health")
def health():
    return jsonify(status="ok")


@app.get("/")
def index():
    return send_from_directory(FRONTEND_DIR, "index.html")


if __name__ == "__main__":
    app.run(debug=False)
