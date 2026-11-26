# Agentra

Full-stack AI Agent & Gmail Operations Workspace built with **Next.js (App Router)**, **TypeScript**, **React**, **Tailwind CSS**, **Lucide React**, **MongoDB Atlas (Mongoose)**, **Google Gemini API**, **OpenAI API**, and **Gmail API (Google OAuth 2.0)**.

## Architecture Overview

- **Single Full-Stack Next.js App (`src/app/`)**:
  - Public routes: `/`, `/login`, `/register`
  - Protected workspace routes (guarded by `src/proxy.ts` + server-side `requirePageUser()`): `/dashboard`, `/agents`, `/agents/[id]`, `/inbox`, `/tasks`, `/settings`
  - Backend REST APIs via Next.js Route Handlers (`src/app/api/`)
- **Database (`src/lib/db/`)**:
  - Cached Mongoose connection singleton (`src/lib/db/mongoose.ts`)
  - User-isolated schemas (`User`, `Agent`, `Conversation`, `Task`, `EmailCache`, `GmailConnection`)
- **Modular AI / LLM Layer (`src/lib/llm/`)**:
  - Unified `LLMProvider` interface (`src/types/llm.ts`)
  - `GeminiProvider` (`@google/genai`), `OpenAIProvider` (`openai`), and `LLMRegistry` + `LLMService`
- **Google OAuth 2.0 & Gmail (`src/lib/google/`)**:
  - Signed CSRF `state` flow supporting both Google Sign-In and Gmail connection (`gmail.readonly`, `gmail.compose`)
  - AES-256-GCM encrypted OAuth tokens persisted in MongoDB with automatic refresh handling

## Setup

1. Copy `.env.example` to `.env.local` and configure your server-side credentials:
   - `MONGODB_URI`
   - `AUTH_SECRET` (32+ random chars)
   - `APP_URL` (e.g. `http://localhost:3000`)
   - `GEMINI_API_KEY`
   - `OPENAI_API_KEY`
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`
   - `GOOGLE_REDIRECT_URI` (e.g. `http://localhost:3000/api/auth/google/callback`)
2. Install dependencies and start the development server:

```bash
npm install
npm run dev
```

3. Build for production:

```bash
npm run build
npm run start
```
