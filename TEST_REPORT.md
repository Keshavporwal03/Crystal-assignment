# Test Report

Status is reported honestly: only items marked **Executed** have been run.

## Executed (2026-12-18, local)
| Check | Result |
|---|---|
| `npm run typecheck` (tsc) | Passed |
| `npm run lint` (ESLint) | Passed, no errors |
| `npm test` (Vitest, `src/lib/scoring.test.ts`) | 14 / 14 passed (average calc, rating bounds, aggregation) |
| `npm run build` (production) | Passed (warning: main chunk >500 kB) |

## Executed against the live Supabase project (2026-12-18)
Result: **32 passed, 0 failed** (`npm run test:db`, 112 seeded reviews, 21 people).
Cases covered:
`npm run test:db` (`scripts/db-tests.mjs`, 30 cases): invalid login, anon blocked, manager sees 21 people / all reviews, employee isolation, employee cannot insert/update/delete, manager append-only, DB-computed average, duplicate employee/month (23505), ratings 0 and 6 rejected, empty comment, bad month, future month, FK, manager_id spoofing, ai_summary forgery blocked, 7-day edit window, ai_insights write blocked, AI function authorization (anon 401, employee cannot read others/team).

## Not yet tested
Hosted-site browser walkthrough of both roles (not deployed yet), AI generation with a real Gemini key (key not yet configured; the function returns its fallback), responsive layouts on devices.

## Known limitations
Shared demo passwords; no password reset/MFA; bundle not code-split.
