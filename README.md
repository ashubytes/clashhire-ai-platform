# ClashHire

A student-friendly platform for AI interview practice, hiring workflows, coding assessment, and live Coding Clash rooms. It includes a PostgreSQL/Prisma data model and role-aware recruiter/admin workspaces.

> **Status:** Core flows, authenticated APIs, admin/recruiter workspaces, persistent interview history, password reset, and a Socket.IO room server are implemented. Local database setup and third-party integrations still need their credentials and services. Review `DEPLOYMENT.md` before production use.

## Requirements
- Node.js 20.9+ (Node 22 recommended)
- npm
- Docker Desktop (for local PostgreSQL) or a PostgreSQL instance

## Quick start

1. Open this folder in VS Code or a terminal.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create local environment file:
   ```bash
   cp .env.example .env
   ```
   On Windows PowerShell use `Copy-Item .env.example .env`. Edit `.env` and replace placeholders with local development values. Never commit `.env`.
4. Start the database:
   ```bash
   docker compose up -d
   docker compose ps
   ```
5. Validate and initialize Prisma:
   ```bash
   npx prisma validate
   npx prisma generate
   npx prisma migrate dev --name init
   ```
6. Seed development data after confirming `SEED_USER_PASSWORD` is set:
   ```bash
   npx prisma db seed
   ```
7. Start the web app (the custom Node server also hosts Socket.IO):
   ```bash
   npm run dev
   ```
8. Open `http://localhost:3000`. Health route: `http://localhost:3000/api/health`.

## Routes
- `/` — marketing homepage
- `/dashboard` — student workspace and activity metrics
- `/interview` — AI interview practice with saved sessions and per-answer feedback
- `/hiring` — job board backed by published database roles (demo fallback without a database)
- `/coding-clash` — room creation, joining, live readiness and code matches
- `/login`, `/register`, `/forgot-password`, `/reset-password` — account flows
- `/recruiter` — company, job, and application pipeline management
- `/admin` — platform metrics, user roles, and company management

## Where to edit
- `app/globals.css` — all main colors, typography, layout, responsive styles, animation.
- `app/page.tsx` — marketing homepage and product narrative.
- `app/dashboard/page.tsx` — workspace dashboard.
- `app/interview/page.tsx` — interview configuration UI.
- `app/hiring/page.tsx` — hiring board and sample roles.
- `app/coding-clash/page.tsx` — Coding Clash page.
- `components/` — reusable brand, navigation, app shell, stats, and clash demo components.
- `prisma/schema.prisma` — database model definitions.
- `PROGRESS.md` and `TODO.md` — implementation state and next work.

## E2E checks

With PostgreSQL running, apply the Prisma schema and seed development data. Install the browser with `npx playwright install chromium`, set `E2E_STUDENT_PASSWORD` to the seeded student's password, then run `npm run test:e2e`. The Playwright suite covers registration, login, applying to a job, creating a room, and submitting code. It uses demo judging unless Judge0 is configured.

## Important integration notes
- Authentication uses signed, HTTP-only session cookies; password reset email needs Resend settings.
- AI interviews use Gemini when configured and clearly labeled demo feedback otherwise.
- Real code judging requires an isolated service such as Judge0. Never run arbitrary code inside the Next.js process.
- Socket.IO is served by the custom Node server and uses PostgreSQL room state; multi-replica deployments need a Socket.IO adapter.
- Seed jobs and accounts are development data. Replace them with verified data before launch.

## Security
Use unique local credentials. Do not expose `.env`, AI API keys, database credentials, hidden tests, or service secrets in client-side code. Restrict database ports to localhost in development. Review rate limits, authorization, input validation, data retention, and privacy disclosures before production.
