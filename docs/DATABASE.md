# Database schema
Migrations: `supabase/migrations/20261218000001_schema.sql` (tables, constraints, indexes, triggers) and `..._000002_rls.sql` (RLS + grants).

| Table | Key columns | Constraints |
|---|---|---|
| `employees` | id (PK, FK auth.users), employee_code (unique), full_name, email (unique), department, designation, role, is_demo, created_at | role in (manager, employee); non-empty text |
| `performance_reviews` | id (PK), employee_id FK, manager_id FK, review_month (date), output_quality, attendance, teamwork, average_score (generated), manager_comment, ai_summary, is_demo, created_at, updated_at | each score 1–5; unique (employee_id, review_month); month = 1st of month; no self review; comment non-empty ≤2000; triggers validate roles, block future months, protect ai_summary |
| `ai_insights` | id (PK), employee_id FK (null = team), review_id FK, insight_type, content jsonb, source, model, data_fingerprint, created_at | insight_type in (review_summary, performance_analysis, recommendations, team_insights) |

RLS summary: managers SELECT all; employees SELECT own rows; managers INSERT reviews as themselves; authoring manager UPDATE within 7 days; no DELETE; `ai_insights` and `ai_summary` writable only by service role (Edge Function); `anon` has no access.
