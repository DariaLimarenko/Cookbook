# Подготовка проекта

Это основа проекта; регистрация, база данных и остальные функции ещё не реализованы.

Требуются Python, Node.js и npm. Из корня репозитория:

```bash
python -m venv .venv
```

В Windows PowerShell активируйте окружение командой `.\.venv\Scripts\Activate.ps1`. Если политика выполнения запрещает активацию, можно не менять её и вызывать Python напрямую: `.\.venv\Scripts\python.exe` вместо `python` в командах ниже. В macOS/Linux используйте `source .venv/bin/activate`.

Затем из корня репозитория:

```bash
python -m pip install -r backend/requirements.txt
cd frontend
npm ci
npm run typecheck
npm run build
cd ..
python backend/app.py
```

Откройте http://127.0.0.1:5000. Страница должна показать «Сервер доступен». Точка GET /api/health возвращает JSON со статусом ok. После изменений TypeScript повторите npm run build из каталога frontend.

Сервер останавливается сочетанием Ctrl+C. Виртуальное окружение, `node_modules` и результат сборки не включаются в Git; `package-lock.json` фиксирует версии npm-зависимостей.

Сервер запускается локально для разработки; настройки для развёртывания и учётных записей будут добавлены отдельно.
