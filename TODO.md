# TODO

## Immediate (needed to use the app)

- [x] **Start PostgreSQL**: local PostgreSQL is running
- [x] **Run migration**: initial migration applied to `clash_hire`
- [x] **Seed dev users**: development users and sample data seeded
- [ ] **Test login** with `student@example.test` / `Dev@ClashHire2026`

## Optional integrations

- [ ] Add `GEMINI_API_KEY` to `.env` for real AI interview questions/feedback
- [ ] Add `JUDGE0_BASE_URL` + `JUDGE0_API_KEY` to `.env` for real code execution
- [ ] Add `RESEND_API_KEY` + `EMAIL_FROM` to `.env` for password-reset and application emails
- [ ] Test full AI interview flow end-to-end

## Real-time (Socket.IO)

- [x] Implement authenticated Socket.IO server for `/coding-clash/room/[id]`
- [x] Broadcast `participant:ready`, `match:start`, `match:result`; use polling only while disconnected
- [x] Reconnect automatically and reset readiness when the final active tab disconnects

## Recruiter Portal UI

- [x] `/recruiter` dashboard for company and job management
- [x] Job creation form connected to `POST /api/jobs`
- [x] Application pipeline view connected to `GET /api/applications?jobId=...`
- [x] Application status update UI connected to `PATCH /api/applications/[id]`

## Admin Dashboard UI

- [x] `/admin` dashboard connected to `GET /api/admin/stats`
- [x] User management table with student/recruiter role updates
- [x] Company management table

## Auth Completeness

- [x] Password reset flow with hashed, expiring, single-use email tokens (Resend configuration required)
- [x] Update profile endpoint `PATCH /api/auth/me`
- [x] Sliding session refresh on activity

## Quality & Security

- [x] In-process rate limiting on login, registration, and password reset
- [x] Plain-text input cleanup on profile, company, job, and application fields
- [x] Same-origin API checks and configurable production CORS origin
- [x] Security headers including CSP, frame protections, and production HSTS
- [x] Playwright E2E coverage for register, login, apply, room creation, and code submission (not run here)
- [ ] Complete keyboard accessibility audit
- [x] Reduced-motion media query support
- [ ] Lighthouse performance audit

## Deployment

- [x] Production environment variable requirements documented in `DEPLOYMENT.md`
- [ ] Configure a provider's pooled PostgreSQL URL in the deployment environment
- [x] GitHub Actions CI workflow for schema, typecheck, and E2E
- [ ] Connect monitoring/error tracking (Sentry or equivalent)
- [x] Deployment guide

## Database

- [x] Add `InterviewSession` model to persist interview history
- [x] Add `InterviewQuestion` + `InterviewAnswer` models for per-answer storage
- [x] Add user profile fields (bio, skills, avatar URL)
- [ ] Add Prisma Accelerate for edge performance (optional)
