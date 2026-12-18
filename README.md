# Crystal People (Lite)

Employee Performance Management System built using React, Supabase and AI.

An internal tool for monthly performance check-ins for a team of ~20. Built for the Crystal Group developer assignment (React · Supabase · free AI API).

## Features
**Manager** – team overview (completion, pending, average, distribution, trend) · employee directory with search/filter · monthly review form (Output Quality, Attendance, Teamwork, 1–5, with rating descriptions, mandatory comment, auto average) · review history · team analytics (department, trend, dimension averages, top performers, needs-improvement) · **AI team insights**.
**Employee** – personal overview · chronological review timeline with manager feedback · charts (trend, dimensions, history) · **AI performance assistant** (analysis + 3–5 recommendations).
**AI review summary** – generated per review, always labelled "AI suggestion", kept separate from manager feedback.
Light/dark mode, skeleton loaders, empty/error states, toasts, responsive layout with mobile navigation.

## Stack
React 19 + TypeScript + Vite · Tailwind CSS 4 · Radix UI primitives (shadcn-style components) · Lucide · Recharts · React Hook Form + Zod · TanStack Query · Supabase (Postgres, Auth, RLS, Edge Functions) · Google Gemini free tier · Vercel.

## Local setup
```bash
npm install
cp .env.example .env        # fill in values (see below)
npm run dev
```
### Environment variables
| Variable | Where | Notes |
|---|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | frontend | public values only |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | local scripts only | seeding / DB tests. Never in the browser, never committed |
| `GEMINI_API_KEY` (`GEMINI_MODEL` optional) | Edge Function secret | `supabase secrets set GEMINI_API_KEY=...` |

### Supabase setup
1. Create a project at supabase.com (free tier).
2. Apply migrations: `supabase link --project-ref <ref>` then `supabase db push` (or paste `supabase/migrations/*.sql` into the SQL editor, in order).
3. Deploy the function: `supabase functions deploy ai-insights` and set `GEMINI_API_KEY` (free key from Google AI Studio).
4. Seed demo data: `npm run seed` (creates 1 manager + 20 employees as Supabase Auth users, plus ~6 months of reviews; idempotent).

## Demo credentials (demo data only)
All seeded records are flagged `is_demo = true`; emails use the reserved `.example` domain. Password for every demo account: `CrystalDemo#2026`.

- Manager: `manager@crystal-demo.example`
- Employees: `aarav.mehta@crystal-demo.example`, `diya.nair@crystal-demo.example`, … (all 20 are listed in `src/data/demo-users.json` and on the login page).

These are real Supabase Auth accounts with shared demo passwords, which is fine for evaluation but **not** a production identity setup (no SSO, no password policy, no MFA).

## Scripts
`npm run dev | build | typecheck | lint | test` (unit tests) · `npm run seed` · `npm run test:db` (integration tests against the live Supabase project: constraints, RLS, isolation, AI function authorization).

## Deployment (Vercel)
Import the repo, framework Vite, build `npm run build`, output `dist`; set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. `vercel.json` already contains the SPA rewrite.

## Docs
[TECHNICAL_DOCUMENTATION.md](TECHNICAL_DOCUMENTATION.md) · [AI_IMPLEMENTATION_NOTE.md](AI_IMPLEMENTATION_NOTE.md) · [TEST_REPORT.md](TEST_REPORT.md) · [SUBMISSION.md](SUBMISSION.md) · [docs/DATABASE.md](docs/DATABASE.md)
