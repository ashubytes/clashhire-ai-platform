# Deployment guide

ClashHire uses a persistent Node.js server because Socket.IO upgrades HTTP connections. Deploy it to a VM, container host, or Node platform that supports long-lived WebSocket connections. A serverless deployment that terminates the custom server will not support live room events.

## Required production settings

Set these as deployment secrets or environment variables. Never commit real values.

- `DATABASE_URL`: PostgreSQL connection URL. Use a provider's pooled URL when available and confirm its pooling mode is compatible with Prisma.
- `SESSION_SECRET`: at least 32 random characters. The server refuses to sign sessions in production when it is missing or too short.
- `APP_ORIGIN`: exact public origin, such as `https://clashhire.example.com`; used for same-origin API checks, CORS, and password reset links.
- `EMAIL_FROM` and `RESEND_API_KEY`: optional, enables password-reset and application status emails through Resend.
- `GEMINI_API_KEY`: optional, enables AI-generated interview prompts and feedback.
- `JUDGE0_BASE_URL` and `JUDGE0_API_KEY`: optional, enables remote code judging.
- `PORT`: optional; defaults to `3000`.

Do not use the development seed in production. Apply checked-in SQL migrations with `npx prisma migrate deploy`, then run `npm run start`. Configure HTTPS at the reverse proxy and ensure it forwards WebSocket upgrade headers.

## Operational limits

The built-in auth rate limiter stores counters in process memory. It works for a single app instance; multiple replicas need a shared Redis-compatible rate-limit store. It reads the first `X-Forwarded-For` address, so configure the trusted reverse proxy to replace that header instead of forwarding arbitrary client input. Socket.IO room events are also process-local, so multiple replicas need a Socket.IO adapter such as Redis and sticky sessions. PostgreSQL pooling is configured through the provider's connection URL; no Prisma Accelerate dependency is required.

The GitHub Actions workflow runs Prisma schema validation, type checking, database setup, and Playwright E2E flows against PostgreSQL. The E2E seed password is disposable CI data. Configure Sentry or another error tracker in your hosting environment before relying on production logs for alerting.
