-- Projects created with "automatically expose new tables" disabled do not grant privileges to service_role.
-- service_role is only used server-side (seed script, Edge Functions); it is never shipped to the browser.
grant all on public.employees, public.performance_reviews, public.ai_insights to service_role;
