-- Row Level Security
alter table public.employees           enable row level security;
alter table public.performance_reviews enable row level security;
alter table public.ai_insights         enable row level security;

-- employees: managers read everyone, employees read only themselves. No client writes.
create policy employees_select on public.employees
  for select to authenticated
  using (public.is_manager() or id = auth.uid());

-- reviews: managers read all; employees read only their own.
create policy reviews_select on public.performance_reviews
  for select to authenticated
  using (public.is_manager() or employee_id = auth.uid());

-- managers create reviews as themselves.
create policy reviews_insert on public.performance_reviews
  for insert to authenticated
  with check (public.is_manager() and manager_id = auth.uid());

-- Review workflow: the authoring manager may correct a review for 7 days after submission.
create policy reviews_update on public.performance_reviews
  for update to authenticated
  using (public.is_manager() and manager_id = auth.uid() and created_at > now() - interval '7 days')
  with check (public.is_manager() and manager_id = auth.uid());

-- no delete policy => reviews are append-only from the client.

-- ai_insights: managers read all, employees read insights about themselves. Writes: service role only.
create policy insights_select on public.ai_insights
  for select to authenticated
  using (public.is_manager() or employee_id = auth.uid());

-- Lock down default grants: anon gets nothing.
revoke all on public.employees, public.performance_reviews, public.ai_insights from anon;
grant select on public.employees, public.ai_insights to authenticated;
grant select, insert, update on public.performance_reviews to authenticated;
