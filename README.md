# CVForge AI

**Build Your Career. Design Your Future.**

CVForge AI is a full-stack SaaS web application for creating professional CVs, personal portfolios, and tailored cover letters with AI assistance, live A4 preview editing, 15 curated templates, vector PDF export, and modular Google Sheets storage.

## Key Features

- **Landing Page & Bilingual UI**: Modern SaaS presentation supporting **English** and **Bahasa Indonesia**, plus **Light** and **Dark** themes.
- **User Dashboard**: Document overview statistics, search and type filters, duplication, snapshot version history, activity logs, and quick actions.
- **6-Step Career Profile Builder**: Personal details (with photo upload), education, work experience, skills, projects (with image upload), and additional sections, each with inline **Improve with AI** controls.
- **AI Career Tools (Server-Side Gemini API)**:
  - Resume optimizer with ATS keyword suggestions and strict anti-hallucination prompting (never invents experience or fabricated metrics).
  - Personal portfolio narrative generator.
  - Cover letter generator supporting 5 tones: Professional, Formal, Confident, Friendly, and Concise.
- **15 Templates**:
  - 7 CV templates (Modern Professional, Minimalist, Corporate, Executive, Creative, Academic, ATS Friendly).
  - 5 Portfolio templates (Personal Branding, Developer, Designer, Marketing, Business Professional).
  - 3 Cover Letter templates (Classic Formal, Modern Minimal, Corporate Professional).
- **Live Split-Screen Editor & Vector A4 PDF Export**: Edit content, reorder or hide sections, switch templates without losing text, customize colors/fonts/spacing, auto-save, and export crisp A4 PDFs named `FullName_CV.pdf`, `FullName_Portfolio.pdf`, or `FullName_CoverLetter.pdf`.
- **Modular Storage Layer**: Uses Google Sheets API v4 via a zero-dependency Service Account JWT adapter when configured, and falls back cleanly to an isolated in-memory **Demo Mode** for local preview.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide Icons
- **Backend**: Express (`server.ts` / `api/index.ts`), Zod validation, scrypt password hashing, HMAC-SHA256 bearer sessions, rate limiting
- **AI**: Google Gemini (`@google/genai` Interactions API on the server)
- **Storage**: Google Sheets API v4 (swappable via `StorageAdapter` in `server/storage.ts`)
- **Deployment**: Vercel Functions (`vercel.json` + `api/index.ts`)

## Environment Variables

Copy `.env.example` to `.env` for local development or add these in **Vercel Project Settings > Environment Variables**:

```env
GEMINI_API_KEY=
APP_URL=
GOOGLE_SERVICE_ACCOUNT_EMAIL=
GOOGLE_PRIVATE_KEY=
GOOGLE_SHEET_ID=
```

Optional: set `SESSION_SECRET` (at least 16 characters) in production so bearer tokens persist across serverless cold starts.

## Google Sheets Setup

1. Create a new Google Sheet and copy its ID from the URL.
2. In Google Cloud Console, enable the **Google Sheets API**.
3. Create a **Service Account** and generate a JSON key.
4. Share your Google Sheet with the service account's `client_email` as **Editor**.
5. Set `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY` (keep `\n` escaped), and `GOOGLE_SHEET_ID`.
6. On first write, CVForge AI automatically creates the four tabs and header rows:
   - `Users`
   - `Documents`
   - `User Profiles`
   - `Activity Logs`

> **Note**: Google Sheets is intended as a lightweight starter store. Implement the `StorageAdapter` interface in `server/storage.ts` to migrate seamlessly to PostgreSQL or Supabase for high concurrency.

## Local Development

```bash
npm install
npm run dev
```

Visit `http://localhost:3000`.

## Deploying to GitHub & Vercel

1. Push this repository to GitHub (ensure `.env` is ignored via `.gitignore`).
2. Import the repository into [Vercel](https://vercel.com).
3. Add your environment variables (`GEMINI_API_KEY`, and optionally Google Sheets credentials + `SESSION_SECRET`).
4. Deploy — `vercel.json` automatically builds the Vite bundle into `dist/` and routes `/api/*` requests to `api/index.ts`.
