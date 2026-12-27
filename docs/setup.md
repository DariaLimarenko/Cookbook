# Подготовка проекта

Это основа проекта; регистрация, база данных и остальные функции ещё не реализованы.

Требуются Python, Node.js и npm. Из корня репозитория:

```bash
python -m venv .venv
```

Активируйте окружение: Windows PowerShell — `.venv\\Scripts\\Activate.ps1`, macOS/Linux — `source .venv/bin/activate`. Затем:

```bash
python -m pip install -r backend/requirements.txt
cd frontend
npm install
npm run typecheck
npm run build
cd ..
python backend/app.py
```

Откройте http://127.0.0.1:5000. Страница должна показать «Сервер доступен». Точка GET /api/health возвращает JSON со статусом ok. После изменений TypeScript повторите npm run build из каталога frontend.

Сервер запускается локально для разработки; настройки для развёртывания и учётных записей будут добавлены отдельно.
