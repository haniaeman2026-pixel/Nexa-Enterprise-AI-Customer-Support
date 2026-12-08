# Nexa — Enterprise AI Customer Support

Nexa is a FastAPI + SQLite customer-support workspace powered by Groq. It includes persistent conversations, a responsive cream/lavender interface with dark mode, operational analytics, a customer directory derived from saved conversations, and a searchable support knowledge library.

## Features

- Groq-powered assistant using a configurable model (default: `openai/gpt-oss-20b`).
- Conversation creation, search, history, priority ordering and status management.
- SQLite persistence for conversations, messages and knowledge articles.
- Knowledge article CRUD with lightweight keyword retrieval injected into relevant AI requests.
- Dashboard metrics and customer directory derived from actual saved records.
- Live health endpoint, JSON export, responsive layout and persistent light/dark theme.
- Server-side API key configuration; secrets are not included in the repository.

## Requirements

- Python 3.10+ (Python 3.12 recommended)
- Groq API key

## Windows setup (PowerShell)

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
notepad .env
python -m uvicorn app:app --reload --host 127.0.0.1 --port 8080
```

Set your own key in `.env`:

```env
GROQ_API_KEY=your_actual_groq_api_key
GROQ_MODEL=openai/gpt-oss-20b
```

Open `http://127.0.0.1:8080`. Interactive API documentation is available at `/docs`; health check at `/api/health`.

## Tests

```powershell
pytest -q
```

Tests cover homepage delivery, health, conversation listing/creation, input validation and missing-key handling. AI responses require a valid Groq key and network access, so live provider calls are not part of the offline test suite.

## Deployment note

The included Vercel adapter is suitable for a demo deployment, but Vercel's serverless filesystem is ephemeral. For durable production data, connect a managed database (for example PostgreSQL) before deploying real customer records. Configure `GROQ_API_KEY` and `GROQ_MODEL` as Vercel environment variables.

## Security

- Never commit `.env`, API keys, database files or virtual environments.
- Do not enter passwords, payment card numbers or authentication codes in the support chat or knowledge base.
- Knowledge articles are internal reference text; only add approved, non-sensitive policies and FAQs.

## Project structure

```text
Nexa-Enterprise-AI-Customer-Support/
├── app.py
├── api/index.py
├── templates/index.html
├── static/style.css
├── static/script.js
├── tests/test_api.py
├── requirements.txt
├── .env.example
├── .gitignore
├── vercel.json
└── README.md
```
