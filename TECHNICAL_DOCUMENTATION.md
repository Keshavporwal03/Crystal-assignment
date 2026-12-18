# Technical Document — Crystal People (Lite)

**Architecture.** Single-page React app (Vite, TypeScript) talking directly to Supabase with the public anon key. Authorization lives in the database (Row Level Security), not in the UI. AI calls go browser → Supabase Edge Function `ai-insights` → Google Gemini; the Gemini key and service-role key exist only as Edge Function secrets.

**Frontend** (`src/`): `pages/manager/*` (Overview, Employees, NewReview, History, Analytics), `pages/employee/*` (Overview, Timeline, Analytics, Assistant), `components/` (ui primitives, charts, AI panels, AppShell), `context/` (auth, theme), `hooks/data.ts` (TanStack Query hooks), `lib/scoring.ts` (pure, unit-tested scoring/aggregation). Route guards redirect by role (`/manager/*`, `/employee/*`).

**Database** (`supabase/migrations`, details in `docs/DATABASE.md`): `employees` (id = auth.users id; role manager|employee), `performance_reviews` (unique `(employee_id, review_month)`, 1–5 CHECKs, `average_score` is a generated column = (OQ+Att+TW)/3, non-empty comment, month must be 1st of month and not in the future), `ai_insights` (jsonb content, source gemini|fallback). Indexes on employee/month, month, manager.

**Roles & security.** Supabase Auth (email+password). RLS: managers read everything; employees read only their own person row, reviews and insights; only managers insert reviews (as themselves); the authoring manager can edit within 7 days; no client deletes; anon has no grants. A trigger blocks changing employee/month/manager and stops clients writing `ai_summary`. The Edge Function re-checks the caller's role (employees only for themselves; team insights and review summaries manager-only). No secrets in the bundle; `.env` is git-ignored.

**AI.** Three server-side features: review summary, employee analysis + 3–5 recommendations (with historical deltas), and manager team insights. Input is real DB records only; names/emails are not sent (team view uses employee codes). Prompt forbids invented data and hiring/firing/promotion/pay statements; output is also screened for such terms. Results are cached by a data fingerprint. If Gemini fails, times out or the key is missing, a deterministic rule-based fallback (computed from the same data) is returned and labelled as such. Output is always labelled "AI suggestion".

**Deployment.** Vercel serves the static build (`vercel.json` SPA rewrite); Supabase hosts DB, Auth and the function.

**Honest limits.** Shared demo passwords; no password reset/MFA; no audit log of edits; AI is advisory only.
