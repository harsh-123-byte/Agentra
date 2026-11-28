<div align="center">

# Agentra

**AI Agent Builder Platform — Build, Equip, and Observe Autonomous AI Agents**

[![Next.js](https://img.shields.io/badge/Next.js-16.4-000000?style=flat-square&logo=nextdotjs)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB_Atlas-Mongoose-47A248?style=flat-square&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Google Gemini](https://img.shields.io/badge/Gemini_API-@google/genai-4285F4?style=flat-square&logo=google&logoColor=white)](https://ai.google.dev/)
[![OpenAI](https://img.shields.io/badge/OpenAI_API-GPT--4o-10A37F?style=flat-square&logo=openai&logoColor=white)](https://platform.openai.com/)

**Live App:** [agentra-pied.vercel.app](https://agentra-pied.vercel.app)

</div>

---

## Overview

**Agentra** is a full-stack AI Agent Builder Platform built as a single **Next.js App Router** application with **TypeScript**, **Tailwind CSS v4**, **MongoDB Atlas (Mongoose)**, **Google Gemini**, **OpenAI**, and **Google OAuth 2.0 (Read-Only Gmail)**.

Every user gets an isolated workspace where they can:
- Create and manage custom AI agents with dedicated system instructions and model bindings.
- Configure and live-test **Google Gemini** and **OpenAI** API keys (encrypted at rest with **AES-256-GCM**).
- Connect their **Gmail account** via Google OAuth 2.0 (`gmail.readonly`, `gmail.compose`, `gmail.send`) to analyze emails and power **Job Auto-Apply**.
- Save a **Candidate Profile** so Agentra scans incoming job emails, writes tailored cover letters, drafts or sends recruiter replies, and queues portal links.
- Author persistent **Memory** blocks and reusable **Markdown Skills** and attach them to multiple agents.
- Run agents in an interactive **Playground** with live execution traces, tool-call inspection, and full execution history.

---

## Key Features

| Module | Route | What You Can Do |
| :--- | :--- | :--- |
| **Overview Dashboard** | `/dashboard` | Monitor live stats (Total Agents, Active Agents, Configured LLMs, Connected Tools, Total Executions), quick actions, and recent activity. |
| **Agent Studio** | `/agents` | Create, search, filter, sort, duplicate, edit, activate/pause, and delete AI agents. |
| **Agent Details** | `/agents/[id]` | Inspect Overview, Configuration (prompt, LLM, tools, memories, skills), and per-agent Execution logs. |
| **Agent Playground** | `/agents/[id]/playground` | Chat with your agent, render Markdown responses, manage conversation threads, and inspect step-by-step **Execution Activity** & **Execution Details**. |
| **LLM Management** | `/llms` | Add Google Gemini or OpenAI credentials, mask & encrypt API keys on the server, and run live **Test Connection** checks. |
| **Tools Library** | `/tools` | Connect/disconnect Gmail via Google OAuth 2.0, inspect Read & Send permissions, and jump to Inbox or Job Auto-Apply. |
| **Gmail Inbox** | `/inbox` | Sync recent Gmail messages (auto-scanning for job openings if enabled), run AI triage/summarization, and extract follow-up tasks. |
| **Job Auto-Apply** | `/jobs` | Save your Candidate Profile, detect job openings in Gmail, match against your skills, and draft or auto-apply to recruiter emails. |
| **Memory** | `/memory`, `/memory/[id]` | Store persistent context blocks (policies, tone, contacts) and assign/remove them across agents. |
| **Skills** | `/skills`, `/skills/[id]` | Write Markdown playbooks with a **Write / Preview** editor (includes an **Email Management** template) and assign them to agents. |
| **Executions** | `/executions`, `/executions/[id]` | Filter and inspect every run's original instruction, final response, LLM used, duration, token count, actual tool calls, and errors. |
| **Settings** | `/settings` | Update profile name, review account details, switch Dark/Light/System appearance, and verify server integration status. |

---

## How Agentra Works

When you submit an instruction in the **Agent Playground** (`POST /api/agents/[id]/run`), Agentra executes a real, transparent backend pipeline:

```text
User Instruction (Playground)
        │
        ▼
┌──────────────────────────────────────────────────────────┐
│ 1. Authenticate & Isolate (HTTP-only JWT + userId check) │
└──────────────────────────┬───────────────────────────────┘
                           ▼
┌──────────────────────────────────────────────────────────┐
│ 2. Load Agent Config + Assigned Memories + Skills (DB)   │
└──────────────────────────┬───────────────────────────────┘
                           ▼
┌──────────────────────────────────────────────────────────┐
│ 3. Execute Tools (if assigned & connected, e.g. Gmail    │
│    gmail.readonly search of recent INBOX messages)       │
└──────────────────────────┬───────────────────────────────┘
                           ▼
┌──────────────────────────────────────────────────────────┐
│ 4. Route to Modular LLMService (Gemini or OpenAI)        │
│    using AES-256-GCM decrypted user key or env key       │
└──────────────────────────┬───────────────────────────────┘
                           ▼
┌──────────────────────────────────────────────────────────┐
│ 5. Persist Execution Trace, Tool Calls, & Conversation   │
│    in MongoDB Atlas and return response to Playground    │
└──────────────────────────────────────────────────────────┘
```

### Security & Privacy Architecture
- **Server-Only Secrets:** API keys (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `GOOGLE_CLIENT_SECRET`, `MONGODB_URI`, `AUTH_SECRET`) never leave the server and are never prefixed with `NEXT_PUBLIC_`.
- **Encrypted Credentials at Rest:** User-submitted LLM API keys and Google OAuth access/refresh tokens are encrypted on the server using **AES-256-GCM** derived from `AUTH_SECRET` before being saved in MongoDB.
- **Route Protection:** [proxy.ts](src/proxy.ts) verifies signed HS256 JWT cookies (`jose`) before rendering protected routes, and every API Route Handler enforces `requireApiUser()` and filters all MongoDB queries by `userId`.
- **Honest Execution & Connection States:** Connection tests (`POST /api/llms/[id]/test`) and agent runs record real successes, latencies, and failures—never fabricated tool calls or simulated outputs when keys are invalid.

---

## How to Use Agentra (Step-by-Step)

### 1. Create Your Account
1. Open `/register` (or click **Continue with Google** on `/login`).
2. Register with your name, email, and password (minimum 8 characters), or sign in via Google OAuth 2.0.

### 2. Add & Test an LLM (`/llms`)
1. Open **LLMs** from the sidebar and click **Add LLM**.
2. Enter a configuration name (e.g., `Gemini Flash Production`).
3. Choose **Google Gemini** (`gemini-3.8-flash`, `gemini-3.7-flash`, `gemini-4-hydrogen`) or **OpenAI** (`gpt-4o-mini`, `gpt-4o`).
4. Paste your API key from [Google AI Studio](https://aistudio.google.com/apikey) or [OpenAI Platform](https://platform.openai.com/api-keys).
5. Click **Test Connection** to verify live connectivity before clicking **Save LLM**.

### 3. Connect Your Gmail Account & Job Auto-Apply (`/tools` & `/jobs`)
1. Open **Tools** from the sidebar and click **Connect Gmail** (or **Reconnect** to grant `gmail.send` / `gmail.compose` if you connected earlier with read-only scopes).
2. Open **Job Apply** (`/jobs`) → **Candidate Profile & Auto-Apply Rules** to save your name, skills, experience/resume text, portfolio links, and preferred mode:
   - **Draft & 1-Click Approve (Recommended):** Automatically creates Gmail drafts or queues applications for your review.
   - **Auto-Send to Recruiter Emails:** Automatically emails verified recruiter addresses (skipping `noreply` addresses), while queuing external ATS links (`LinkedIn`, `Workday`, `Greenhouse`, etc.) with tailored cover letters and action tasks.
3. Click **Sync & Scan Gmail** anytime (or let `/inbox` sync and the daily `/api/cron/jobs` cron run automatically).

> **Safety Guardrail:** Automated `noreply` senders are never emailed automatically, and external web portal applications are queued with a tailored cover letter and direct apply link rather than auto-submitting third-party forms.

### 4. Add Memory & Skills (`/memory` & `/skills`)
- **Memory (`/memory`):** Click **Create Memory** to save persistent facts (e.g., VIP contacts, company tone, scheduling rules). Open any memory to assign/unassign it to specific agents.
- **Skills (`/skills`):** Click **Create Skill**, optionally click **Use Email Management Template**, write instructions using the **Write / Preview** Markdown editor, and assign the skill to one or more agents.

### 5. Build & Run an Agent (`/agents`)
1. Open **Agents → Create Agent**.
2. Fill in **Basic Information** (Name, Description, System Instructions).
3. Select your tested configuration under **LLM Configuration**.
4. Check **Gmail** under **Tools** (optional), and select any **Memories** and **Skills** to attach.
5. Click **Create Agent**, then click **Run** to open `/agents/[id]/playground`.
6. Enter an instruction (e.g., *"Summarize my recent emails and list any deadlines"*) and press **Enter**.
7. Expand **Execution Activity** on the right to inspect every backend step, tool call, duration, and token count, or review all runs anytime under **Executions** (`/executions`).

---

## Tech Stack

- **Framework:** Next.js 16.4 (App Router, `proxy.ts`, Route Handlers, Cache Components)
- **Language & UI:** TypeScript 5, React 19, Tailwind CSS v4 (`@tailwindcss/postcss`), Lucide React
- **Database:** MongoDB Atlas & Mongoose 9
- **AI SDKs:** `@google/genai` (Google Gemini), `openai` (OpenAI)
- **Google Integration:** `googleapis` (Google OAuth 2.0 & Gmail API v1)
- **Auth & Validation:** `jose` (JWT), `bcryptjs`, `zod`, Node `crypto` (AES-256-GCM)

---

## Local Development Setup

### Prerequisites
- **Node.js** `>= 22.0.0` and **npm**
- A free **[MongoDB Atlas](https://cloud.mongodb.com/)** cluster
- A **[Google AI Studio](https://aistudio.google.com/apikey)** API key (Gemini) and/or **[OpenAI](https://platform.openai.com/api-keys)** API key
- A **[Google Cloud Console](https://console.cloud.google.com/)** OAuth 2.0 Web Client ID with **Gmail API** enabled

### 1. Clone & Install
```bash
git clone https://github.com/harsh-123-byte/Agentra.git
cd Agentra
npm install
```

### 2. Configure `.env.local`
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```

Populate `.env.local`:
```env
# MongoDB Atlas Connection
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/agentra?retryWrites=true&w=majority

# Session & AES-256-GCM Encryption Secret (32+ random characters)
AUTH_SECRET=replace-with-a-long-random-32-plus-char-secret-key

# Public App Base URL
APP_URL=http://localhost:3000

# AI Provider Keys (Server-side fallback / default keys)
GEMINI_API_KEY=your-gemini-api-key
OPENAI_API_KEY=your-openai-api-key

# Google OAuth 2.0 & Gmail API
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/google/callback
```

### 3. Run Locally
```bash
# Start development server
npm run dev

# Typecheck & lint
npx tsc --noEmit
npm run lint

# Build & start production server
npm run build
npm run start
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Deployment (Vercel + Google Cloud Console)

1. **Push to GitHub** and import the repository into [Vercel](https://vercel.com/new).
2. **Set Environment Variables in Vercel** (**Project Settings → Environment Variables**):
   - Add `MONGODB_URI`, `AUTH_SECRET`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
   - Set `APP_URL=https://your-domain.vercel.app` (no trailing slash).
   - Set `GOOGLE_REDIRECT_URI=https://your-domain.vercel.app/api/auth/google/callback`.
3. **MongoDB Atlas Network Access:** Allow `0.0.0.0/0` under **Security → Network Access** so Vercel serverless functions can connect.
4. **Google Cloud Console OAuth Setup:**
   - Under **Credentials → OAuth 2.0 Client ID**, add `https://your-domain.vercel.app` to **Authorized JavaScript origins** and `https://your-domain.vercel.app/api/auth/google/callback` to **Authorized redirect URIs**.
   - Under **Google Auth Platform → Branding**, set your Home page, `/privacy`, and `/terms` URLs.
   - Under **Audience**, click **Publish App** so external users can sign in and connect their Gmail accounts.
5. **Verify Live Deployment:** Visit `https://your-domain.vercel.app/api/health` and confirm all readiness flags return `true`.

---

## Project Structure

```text
src/
├── proxy.ts                        # Next.js 16 route protection (JWT session check)
├── types/                          # Shared TypeScript interfaces (Agent, LLM, Gmail, API)
├── lib/
│   ├── auth/                       # JWT (jose), password hashing (bcryptjs), session helpers
│   ├── config/env.ts               # Server-only environment config & readiness checks
│   ├── crypto/encryption.ts        # AES-256-GCM encryption for OAuth tokens & API keys
│   ├── db/
│   │   ├── mongoose.ts             # Cached Mongoose connection singleton
│   │   └── models/                 # User, Agent, LLMConfig, Memory, Skill, Execution,
│   │                               # Conversation, GmailConnection, EmailCache, Task
│   ├── demo/store.ts               # In-memory fallback store when MONGODB_URI is unset
│   ├── google/                     # Google OAuth 2.0 client & Gmail v1 API helpers
│   ├── llm/                        # Modular LLMProvider interface, Gemini & OpenAI providers
│   └── services/                   # Domain services (agent, llmConfig, memory, skill,
│                                   # tool, execution, inbox, task, dashboard)
├── components/
│   ├── ui/                         # Reusable design system (Button, ModalDialog, Tabs, Table…)
│   ├── layout/                     # Collapsible AppShell sidebar & WorkspaceUserContext
│   ├── auth/                       # Two-column AuthSplitShell & AuthForm
│   ├── agents/                     # AgentStudio, AgentFormModal, AgentDetails, Playground
│   ├── llms/                       # LLMsClient (add, edit, mask, live test connection)
│   ├── tools/                      # ToolsClient (Gmail OAuth connect, permissions modal)
│   ├── memory/                     # MemoryClient & MemoryDetailClient
│   ├── skills/                     # SkillsClient (Write/Preview Markdown) & SkillDetailClient
│   ├── executions/                 # ExecutionsClient & ExecutionDetailClient
│   └── settings/                   # Tabbed SettingsClient
└── app/
    ├── page.tsx                    # Public landing page
    ├── privacy/page.tsx            # Public Privacy Policy
    ├── terms/page.tsx              # Public Terms of Service
    ├── (auth)/                     # /login, /register
    ├── (app)/                      # Protected routes (/dashboard, /agents, /llms,
    │                               # /tools, /memory, /skills, /executions, /inbox, /tasks, /settings)
    └── api/                        # Next.js Route Handlers for every module
```
