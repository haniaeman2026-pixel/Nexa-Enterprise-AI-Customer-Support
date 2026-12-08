import os
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

try:
    from groq import Groq
except ImportError:
    Groq = None

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")
if os.getenv("VERCEL"):
    DB_PATH = Path("/tmp/nexa.db")
else:
    DB_PATH = BASE_DIR / "nexa.db"
MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-20b")
SYSTEM_PROMPT = """You are Nexa, a professional enterprise customer support assistant.
Be warm, concise, accurate, and solution-oriented. Ask one clear follow-up question
when necessary. Never invent order status, refunds, prices, policies, or account data.
If a request needs private account access or a human decision, explain the limitation
and recommend contacting a human support agent. Never ask for passwords, full card
numbers, or authentication codes. Do not claim an action was completed unless a
connected system confirms it."""

app = FastAPI(title="Nexa | Enterprise Customer Support", version="2.0.0")
app.mount("/static", StaticFiles(directory=BASE_DIR / "static"), name="static")


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    with db() as conn:
        conn.executescript("""
        CREATE TABLE IF NOT EXISTS conversations (
            id TEXT PRIMARY KEY,
            customer_name TEXT NOT NULL,
            subject TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'open',
            priority TEXT NOT NULL DEFAULT 'normal',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            conversation_id TEXT NOT NULL,
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            created_at TEXT NOT NULL,
            FOREIGN KEY(conversation_id) REFERENCES conversations(id)
        );
        CREATE TABLE IF NOT EXISTS knowledge_articles (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            category TEXT NOT NULL DEFAULT 'General',
            content TEXT NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        """)
        count = conn.execute("SELECT COUNT(*) FROM conversations").fetchone()[0]
        if count == 0:
            samples = [
                ("Maya Chen", "Order delivery question", "open", "normal",
                 "Hi, I would like to know how I can track my recent order."),
                ("Daniel Brooks", "Account access support", "open", "high",
                 "I am having trouble signing in to my account."),
                ("Ava Patel", "Billing clarification", "resolved", "low",
                 "Could you explain where I can find my invoice?")
            ]
            for name, subject, status, priority, first_message in samples:
                cid, now = str(uuid.uuid4()), utc_now()
                conn.execute(
                    "INSERT INTO conversations VALUES(?,?,?,?,?,?,?)",
                    (cid, name, subject, status, priority, now, now)
                )
                conn.execute(
                    "INSERT INTO messages(conversation_id,role,content,created_at) VALUES(?,?,?,?)",
                    (cid, "user", first_message, now)
                )
                conn.execute(
                    "INSERT INTO messages(conversation_id,role,content,created_at) VALUES(?,?,?,?)",
                    (cid, "assistant",
                     "Thanks for contacting Nexa Support. I can help guide you through the next steps. "
                     "Please avoid sharing passwords or payment details in this chat.", now)
                )


init_db()


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=6000)
    conversation_id: Optional[str] = None


class ConversationRequest(BaseModel):
    customer_name: str = Field(default="Guest Customer", min_length=1, max_length=80)
    subject: str = Field(min_length=1, max_length=160)
    priority: str = Field(default="normal", pattern="^(low|normal|high|urgent)$")


class StatusRequest(BaseModel):
    status: str = Field(pattern="^(open|pending|resolved)$")


class KnowledgeArticleRequest(BaseModel):
    title: str = Field(min_length=3, max_length=140)
    category: str = Field(default="General", min_length=2, max_length=60)
    content: str = Field(min_length=20, max_length=12000)


@app.get("/", response_class=HTMLResponse)
def home():
    return (BASE_DIR / "templates" / "index.html").read_text(encoding="utf-8")


@app.get("/api/health")
def health():
    key = os.getenv("GROQ_API_KEY", "").strip()
    configured = bool(key and key != "your_groq_api_key_here")
    return {
        "status": "ok",
        "service": "Nexa",
        "model": MODEL,
        "groq_configured": configured,
        "ai_status": "ready" if configured and Groq else "needs_configuration"
    }


@app.get("/api/overview")
def overview():
    with db() as conn:
        return {
            "total_conversations": conn.execute("SELECT COUNT(*) FROM conversations").fetchone()[0],
            "open_conversations": conn.execute("SELECT COUNT(*) FROM conversations WHERE status='open'").fetchone()[0],
            "pending_conversations": conn.execute("SELECT COUNT(*) FROM conversations WHERE status='pending'").fetchone()[0],
            "resolved_conversations": conn.execute("SELECT COUNT(*) FROM conversations WHERE status='resolved'").fetchone()[0],
            "total_messages": conn.execute("SELECT COUNT(*) FROM messages").fetchone()[0],
        }


@app.get("/api/conversations")
def list_conversations():
    with db() as conn:
        rows = conn.execute("""
            SELECT c.*,
              (SELECT content FROM messages m WHERE m.conversation_id=c.id ORDER BY m.id DESC LIMIT 1) AS last_message
            FROM conversations c ORDER BY
              CASE c.priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 ELSE 2 END,
              c.updated_at DESC
        """).fetchall()
    return [dict(row) for row in rows]


@app.post("/api/conversations")
def create_conversation(data: ConversationRequest):
    cid, now = str(uuid.uuid4()), utc_now()
    with db() as conn:
        conn.execute(
            "INSERT INTO conversations VALUES(?,?,?,'open',?,?,?)",
            (cid, data.customer_name, data.subject, data.priority, now, now)
        )
    return {"id": cid, "customer_name": data.customer_name, "subject": data.subject,
            "status": "open", "priority": data.priority, "created_at": now, "updated_at": now}


@app.get("/api/conversations/{cid}/messages")
def get_messages(cid: str):
    with db() as conn:
        exists = conn.execute("SELECT id FROM conversations WHERE id=?", (cid,)).fetchone()
        if not exists:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        rows = conn.execute(
            "SELECT role,content,created_at FROM messages WHERE conversation_id=? ORDER BY id",
            (cid,)
        ).fetchall()
    return [dict(row) for row in rows]


@app.patch("/api/conversations/{cid}/status")
def update_status(cid: str, data: StatusRequest):
    with db() as conn:
        cur = conn.execute(
            "UPDATE conversations SET status=?, updated_at=? WHERE id=?",
            (data.status, utc_now(), cid)
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Conversation not found.")
    return {"id": cid, "status": data.status}


@app.get("/api/knowledge")
def list_knowledge_articles():
    with db() as conn:
        rows = conn.execute(
            "SELECT id,title,category,content,created_at,updated_at FROM knowledge_articles ORDER BY updated_at DESC"
        ).fetchall()
    return [dict(row) for row in rows]


@app.post("/api/knowledge")
def create_knowledge_article(data: KnowledgeArticleRequest):
    article_id, now = str(uuid.uuid4()), utc_now()
    with db() as conn:
        conn.execute(
            "INSERT INTO knowledge_articles(id,title,category,content,created_at,updated_at) VALUES(?,?,?,?,?,?)",
            (article_id, data.title.strip(), data.category.strip(), data.content.strip(), now, now)
        )
    return {"id": article_id, "title": data.title.strip(), "category": data.category.strip(),
            "content": data.content.strip(), "created_at": now, "updated_at": now}


@app.delete("/api/knowledge/{article_id}")
def delete_knowledge_article(article_id: str):
    with db() as conn:
        cur = conn.execute("DELETE FROM knowledge_articles WHERE id=?", (article_id,))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Knowledge article not found.")
    return {"deleted": True, "id": article_id}


def retrieve_knowledge(query: str, limit: int = 4):
    """Small local lexical retrieval layer; only saved articles can ground answers."""
    import re
    terms = {word for word in re.findall(r"[a-z0-9]{3,}", query.lower())}
    if not terms:
        return []
    with db() as conn:
        rows = conn.execute("SELECT title,category,content FROM knowledge_articles").fetchall()
    ranked = []
    for row in rows:
        haystack = f"{row['title']} {row['category']} {row['content']}".lower()
        score = sum(1 for term in terms if term in haystack)
        if score:
            ranked.append((score, row))
    ranked.sort(key=lambda item: item[0], reverse=True)
    return [dict(row) for score, row in ranked[:limit]]


@app.post("/api/chat")
def chat(data: ChatRequest):
    message = data.message.strip()
    if not message:
        raise HTTPException(status_code=422, detail="Message cannot be empty.")

    key = os.getenv("GROQ_API_KEY", "").strip()
    if not key or key == "your_groq_api_key_here":
        raise HTTPException(status_code=503, detail="Groq API key is not configured. Add GROQ_API_KEY to your local .env file.")
    if Groq is None:
        raise HTTPException(status_code=500, detail="Groq SDK is missing. Run pip install -r requirements.txt.")

    cid = data.conversation_id
    if cid:
        with db() as conn:
            found = conn.execute("SELECT id FROM conversations WHERE id=?", (cid,)).fetchone()
            history = conn.execute(
                "SELECT role,content FROM messages WHERE conversation_id=? ORDER BY id DESC LIMIT 20", (cid,)
            ).fetchall() if found else []
        if not found:
            raise HTTPException(status_code=404, detail="Conversation not found.")
    else:
        created = create_conversation(ConversationRequest(subject=message[:70] or "Support request"))
        cid = created["id"]
        history = []

    articles = retrieve_knowledge(message)
    knowledge_context = ""
    if articles:
        knowledge_context = "\n\nVerified workspace knowledge articles (use only when relevant; do not infer beyond them):\n" + "\n\n".join(
            f"[{a['category']}] {a['title']}: {a['content']}" for a in articles
        )

    try:
        client = Groq(api_key=key)
        completion = client.chat.completions.create(
            model=MODEL,
            messages=[{"role": "system", "content": SYSTEM_PROMPT + knowledge_context}] +
                     [{"role": row["role"], "content": row["content"]} for row in reversed(history)] +
                     [{"role": "user", "content": message}],
            temperature=0.35,
            max_tokens=850,
        )
        answer = completion.choices[0].message.content or "I could not generate a response. Please try again."
    except Exception as exc:
        # Do not save a user turn when the provider failed; the customer can safely retry.
        raise HTTPException(status_code=502, detail="The AI provider is temporarily unavailable. Please retry in a moment.") from exc

    now = utc_now()
    with db() as conn:
        conn.execute("INSERT INTO messages(conversation_id,role,content,created_at) VALUES(?,?,?,?)", (cid, "user", message, now))
        conn.execute("INSERT INTO messages(conversation_id,role,content,created_at) VALUES(?,?,?,?)", (cid, "assistant", answer, now))
        conn.execute("UPDATE conversations SET updated_at=? WHERE id=?", (now, cid))
    return {"conversation_id": cid, "reply": answer, "model": MODEL, "created_at": now,
            "knowledge_sources": [a["title"] for a in articles]}


@app.get("/api/export")
def export_data():
    with db() as conn:
        conversations = [dict(row) for row in conn.execute("SELECT * FROM conversations")]
        messages = [dict(row) for row in conn.execute("SELECT * FROM messages")]
        articles = [dict(row) for row in conn.execute("SELECT * FROM knowledge_articles")]
    return {"conversations": conversations, "messages": messages, "knowledge_articles": articles}

