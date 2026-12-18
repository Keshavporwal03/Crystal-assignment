# AI Implementation Note

**Why this use of AI.** Managers writing 20 reviews a month rarely have time to look across months or across the team, and employees get a score plus a sentence with no sense of what to do next. The valuable job for AI here is *synthesis over real data*: turning a series of scores and comments into trends, gaps and concrete next steps. So the AI does not generate scores or decide anything; it reads stored reviews and produces (1) a review summary, (2) an employee analysis with 3–5 practical recommendations, and (3) team-level insights for the manager.

**How data is processed.** The Edge Function reads reviews from Supabase with the caller's identity verified and role enforced, builds a compact JSON (scores, month-over-month changes, trimmed comments), and sends it to Gemini (free tier) with strict rules: use only supplied data, say so when data is thin, no employment decisions. Names and emails are not sent. Responses are validated as JSON, screened for decision language, cached by data fingerprint, and stored in `ai_insights`. Failures fall back to a rule-based summary computed from the same numbers, clearly labelled.

**Limitations.** Free-tier quotas/latency; Gemini can still phrase things imperfectly despite guardrails; comments are free text so tone is only as good as the manager's input; no evaluation set to measure output quality; small data (≤12 months per person).

**With more time.** Evaluation set and regression tests for prompts; manager approval before AI text is shown to employees; per-user rate limits; sentiment/theme extraction across comments; streaming responses; an audit log of AI outputs.
