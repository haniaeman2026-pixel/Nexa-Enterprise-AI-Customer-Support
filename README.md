# Nexa | Enterprise AI Customer Support

![Nexa Animated Header](https://capsule-render.vercel.app/api?type=waving&height=220&color=0:9B83C5,50:C9B9E8,100:F1EAFB&text=NEXA&fontColor=4B3B68&fontSize=75&fontAlignY=38&desc=Enterprise%20AI%20Customer%20Support&descAlignY=58&descSize=19)

![Animated Introduction](https://readme-typing-svg.demolab.com?font=Georgia&weight=600&size=24&duration=2500&pause=900&color=9B83C5&center=true&vCenter=true&width=750&lines=Intelligent+Customer+Support;AI-Powered+Conversations;Smarter+Support.+Better+Experiences)

[![LIVE DEMO](https://img.shields.io/badge/LIVE%20DEMO-Visit%20Nexa-9B83C5?style=for-the-badge&logo=vercel&logoColor=white)](https://nexa-enterprise-ai-customer-support.vercel.app/)
![Python](https://img.shields.io/badge/Python-3.12-8B78B5?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-Backend-9B83C5?style=for-the-badge&logo=fastapi&logoColor=white)
![Groq](https://img.shields.io/badge/AI-Groq-7656A8?style=for-the-badge)

**An AI-powered customer support platform built to make customer conversations smarter, faster, and more organized.**

---

## ✦ Overview

**Nexa** is an Enterprise AI Customer Support application that combines artificial intelligence with a customer support management interface.

It is designed to help support teams manage customer conversations, organize requests, maintain support knowledge, and provide AI-assisted responses through a conversational interface.

The platform integrates the Groq API with a FastAPI backend to deliver an intelligent support experience.

## ✦ Key Features

- **AI-Powered Chat:** Conversational customer support powered by Groq.
- **Conversation Management:** Organize and manage customer conversations.
- **Priority Management:** Categorize support requests by priority.
- **Status Tracking:** Manage open, pending, and resolved conversations.
- **Support Knowledge Base:** Manage support articles, FAQs, and instructions.
- **Conversation History:** Store and retrieve conversation messages.
- **Responsive Interface:** Modern customer support dashboard.
- **Environment Configuration:** Keep API credentials in environment variables.

## ✦ Technology Stack

| Technology  | Purpose                          |
| ----------- | -------------------------------- |
| Python      | Backend development              |
| FastAPI     | REST API and application backend |
| Groq API    | AI-powered responses             |
| GPT-OSS-20B | Configured language model        |
| SQLite      | Database                         |
| HTML5       | Frontend structure               |
| CSS3        | UI styling                       |
| JavaScript  | Frontend interactions            |
| Vercel      | Deployment                       |

## ✦ Application Preview

The Nexa interface follows a soft lavender, cream, and purple visual direction, creating a clean and professional customer support experience.

\<!-- Add screenshots here when available -->

## ✦ Live Deployment



**Live URL:**
[https://nexa-enterprise-ai-customer-support.vercel.app/](https://nexa-enterprise-ai-customer-support.vercel.app/)

## ✦ Run Locally

### 1. Clone the repository

```bash
git clone https://github.com/haniaeman2026-pixel/Nexa-Enterprise-AI-Customer-Support.git
```

### 2. Navigate to the project

```bash
cd Nexa-Enterprise-AI-Customer-Support
```

### 3. Create a virtual environment

```bash
python -m venv .venv
```

### 4. Activate the environment

**Windows PowerShell:**

```powershell
.venv\Scripts\Activate.ps1
```

### 5. Install dependencies

```bash
python -m pip install -r requirements.txt
```

### 6. Configure environment variables

Create a `.env` file in the project root:

```env
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-20b
```

**Important:** Never upload your actual API key or `.env` file to GitHub.

### 7. Start the application

```bash
python -m uvicorn app:app --reload --host 127.0.0.1 --port 8080
```

Open in your browser:

```text
http://127.0.0.1:8080
```

## ✦ Environment Configuration

| Variable       | Description               |
| -------------- | ------------------------- |
| `GROQ_API_KEY` | Your Groq API key         |
| `GROQ_MODEL`   | Language model identifier |

## ✦ Project Structure

```text
Nexa-Enterprise-AI-Customer-Support/
│
├── api/
│   └── index.py
│
├── static/
│   ├── style.css
│   └── script.js
│
├── templates/
│   └── index.html
│
├── app.py
├── requirements.txt
├── .env.example
├── .gitignore
└── README.md
```

## ✦ Future Improvements

- Persistent cloud database integration
- Advanced knowledge retrieval
- Customer analytics and reporting
- Authentication and role-based access
- Advanced support automation

---
---

## ✦ Developed By

![Developed by Hania Eman](https://capsule-render.vercel.app/api?type=waving&height=200&color=0:7656A8,50:9B83C5,100:E8DDF7&text=Developed%20by%20Hania%20Eman&fontColor=FFFFFF&fontSize=32&fontAlignY=48&animation=fadeIn)

![AI Developer](https://readme-typing-svg.demolab.com?font=Georgia&weight=600&size=20&duration=2500&pause=1000&color=9B83C5&center=true&vCenter=true&width=600&lines=AI+%26+Data+Science;Python+Development;Generative+AI+Enthusiast)

<p align="center">
  <a href="https://github.com/haniaeman2026-pixel">GitHub Profile</a>
  &nbsp; • &nbsp;
  <a href="https://nexa-enterprise-ai-customer-support.vercel.app/">Live Project</a>
</p>

![Lavender Footer](https://capsule-render.vercel.app/api?type=waving&height=100&section=footer&color=0:F1EAFB,100:9B83C5)
