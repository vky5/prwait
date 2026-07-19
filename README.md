# prwait

All your open-source PRs in one view — raised, merged, still open, across every repo — sorted by age, with each repo's own typical wait time for context.

## What it does

- **Personal PR dashboard** (`/`, `/prs/[username]`) — sign in with GitHub and see every PR you've opened, split into open and merged, with pagination and a 6/12-month window toggle. Can be scoped to external repos only (excluding ones you own) or all repos. Runs on your own GitHub rate limit via OAuth, not a shared server token.
- **Repo stats** (`/repo/[owner]/[repo]`) — look up any repo and see its merge activity: merge ratio, median wait time for external vs. internal contributors, top mergers, oldest open PRs, weekly merge trend, and contributor growth (including a world map of contributor locations).

Repo stats are cached for 24h in Postgres when `DATABASE_URL` is set; without it, stats are computed live on every request. Without `GITHUB_TOKEN`, repo stats fall back to placeholder data automatically.

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment variables

Copy `.env.local.example` to `.env.local` and fill in:

- `GITHUB_TOKEN` — GitHub personal access token, public read scope only. Without it, repo stats fall back to placeholder data.
- `DATABASE_URL` — Postgres connection string (e.g. Neon). Without it, repo stats are computed live on every request instead of cached for 24h.
- `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET` — GitHub OAuth App credentials for the `/prs` personal PR tracker login. Register a *new* OAuth App at github.com/settings/developers (classic OAuth Apps only support one callback URL, so don't reuse another project's). Callback URL for dev: `http://localhost:3000/api/auth/callback/github`.
- `AUTH_SECRET` — random secret for session signing. Generate with `openssl rand -base64 32`.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · NextAuth (GitHub OAuth) · Postgres · Recharts · d3-geo / world-atlas (choropleth map)
