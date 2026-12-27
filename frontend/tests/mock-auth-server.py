"""Только для ручной проверки интерфейса: данные не настоящие и не сохраняются."""
from pathlib import Path
from flask import Flask, jsonify, request

frontend = Path(__file__).resolve().parents[1]
app = Flask(__name__, static_folder=str(frontend), static_url_path="/static")


@app.get("/")
def index():
    html = (frontend / "index.html").read_text(encoding="utf-8")
    banner = '<div role="status" style="background:#fff1ce;color:#523d1b;padding:12px;text-align:center">ТЕСТОВЫЙ РЕЖИМ: ответы имитированы, аккаунты не создаются и не сохраняются.</div>'
    return html.replace("<body>", "<body>" + banner, 1)


@app.get("/api/auth/me")
def me():
    if request.cookies.get("mock_session") != "demo":
        return jsonify(error={"code": "UNAUTHENTICATED", "message": "Нет сессии"}), 401
    return jsonify(user={"id": 1, "name": "Тестовая Анна", "email": "anna@example.com"})


@app.get("/api/auth/csrf")
def csrf():
    return jsonify(csrfToken="test-only")


@app.post("/api/auth/login")
@app.post("/api/auth/register")
def login():
    if request.headers.get("X-CSRF-Token") != "test-only":
        return jsonify(error={"code": "CSRF_INVALID", "message": "Ошибка запроса"}), 403
    response = jsonify(user={"id": 1, "name": "Тестовая Анна", "email": "anna@example.com"})
    response.set_cookie("mock_session", "demo", httponly=True, samesite="Lax")
    return response, 201 if request.path.endswith("register") else 200


@app.post("/api/auth/logout")
def logout():
    if request.headers.get("X-CSRF-Token") != "test-only":
        return jsonify(error={"code": "CSRF_INVALID", "message": "Ошибка запроса"}), 403
    response = app.response_class(status=204)
    response.delete_cookie("mock_session")
    return response


if __name__ == "__main__":
    app.run(port=5001, debug=False)
