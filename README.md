# Thread

Your Gmail and Google Calendar, handled. Thread is an AI-powered email and
calendar client: a priority inbox, plain-language scheduling, and an
assistant that drafts, summarizes, and schedules on your behalf.

## Stack

- [Next.js 15](https://nextjs.org) (App Router) + React 19 + Tailwind CSS v4
- [Better Auth](https://better-auth.com) — email/password + Google/GitHub OAuth
- [Drizzle ORM](https://orm.drizzle.team) + PostgreSQL
- [tRPC v11](https://trpc.io)
- [Corsair](https://corsair.dev) — Gmail / Google Calendar integration layer
- [Vercel AI SDK](https://sdk.vercel.ai) + Google Gemini

## Local development

```bash
pnpm install
cp .env.example .env          # fill in the values (see comments inside)
./start-database.sh           # local Postgres via Docker
pnpm db:push                  # apply schema
pnpm dev
```

`pnpm check` runs lint + typecheck.

## Key routes

| Route | Purpose |
| --- | --- |
| `/` | Public homepage |
| `/privacy`, `/terms` | Legal pages (required for Google OAuth verification) |
| `/inbox`, `/calendar`, `/focus` | The mail and calendar workspace |
| `/chat` | The assistant |
| `/settings` | Integration status, disconnect/revoke Google, delete account |
| `/api/health` | Liveness probe (DB ping) |

## Production

- **Deployment:** [docs/deployment.md](docs/deployment.md) — environment
  variables, Google Cloud setup, ops (health check, structured logs,
  security headers).
- **Google OAuth verification:** [docs/google-oauth-verification.md](docs/google-oauth-verification.md)
  — scope justifications, Limited Use compliance, submission checklist.
- Google scopes are defined in one place: `src/server/integrations.ts`.
