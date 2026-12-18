-- Crystal People (Lite) — core schema
-- employees.id == auth.users.id so Supabase Auth identities map 1:1 to people records.

create table public.employees (
  id            uuid primary key references auth.users (id) on delete cascade,
  employee_code text        not null unique,
  full_name     text        not null check (length(btrim(full_name)) > 0),
  email         text        not null unique,
  department    text        not null check (length(btrim(department)) > 0),
  designation   text        not null check (length(btrim(designation)) > 0),
  role          text        not null check (role in ('manager', 'employee')),
  is_demo       boolean     not null default false,
  created_at    timestamptz not null default now()
);
comment on table public.employees is 'People records. is_demo = true marks seeded demo data.';

create index employees_role_idx       on public.employees (role);
create index employees_department_idx on public.employees (department);

create table public.performance_reviews (
  id              uuid primary key default gen_random_uuid(),
  employee_id     uuid        not null references public.employees (id) on delete cascade,
  manager_id      uuid        not null references public.employees (id) on delete restrict,
  review_month    date        not null,
  output_quality  smallint    not null check (output_quality between 1 and 5),
  attendance      smallint    not null check (attendance between 1 and 5),
  teamwork        smallint    not null check (teamwork between 1 and 5),
  average_score   numeric(3,2) generated always as
                    (round((output_quality + attendance + teamwork) / 3.0, 2)) stored,
  manager_comment text        not null check (length(btrim(manager_comment)) > 0 and length(manager_comment) <= 2000),
  ai_summary      text,
  is_demo         boolean     not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  -- review_month is always the first day of the month
  constraint review_month_is_first_of_month check (review_month = date_trunc('month', review_month)::date),
  constraint one_review_per_employee_month unique (employee_id, review_month),
  constraint no_self_review check (employee_id <> manager_id)
);
comment on column public.performance_reviews.ai_summary is 'AI-generated summary. Written only by the ai-insights Edge Function (service role); never manager feedback.';

create index reviews_employee_month_idx on public.performance_reviews (employee_id, review_month desc);
create index reviews_month_idx          on public.performance_reviews (review_month);
create index reviews_manager_idx        on public.performance_reviews (manager_id);

create table public.ai_insights (
  id               uuid primary key default gen_random_uuid(),
  employee_id      uuid references public.employees (id) on delete cascade,   -- null = team-level insight
  review_id        uuid references public.performance_reviews (id) on delete cascade,
  insight_type     text not null check (insight_type in ('review_summary','performance_analysis','recommendations','team_insights')),
  content          jsonb not null,
  source           text not null default 'gemini' check (source in ('gemini','fallback')),
  model            text,
  data_fingerprint text,
  created_at       timestamptz not null default now()
);
create index ai_insights_lookup_idx on public.ai_insights (employee_id, insight_type, created_at desc);
create index ai_insights_review_idx on public.ai_insights (review_id);

-- ---------- helper functions ----------
create or replace function public.is_manager()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'manager' from public.employees where id = auth.uid()), false)
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- Validates roles, blocks future months, and protects immutable / server-owned columns.
create or replace function public.validate_review()
returns trigger language plpgsql as $$
begin
  if not exists (select 1 from public.employees where id = new.employee_id and role = 'employee') then
    raise exception 'employee_id must reference an employee with role employee';
  end if;
  if not exists (select 1 from public.employees where id = new.manager_id and role = 'manager') then
    raise exception 'manager_id must reference an employee with role manager';
  end if;
  if tg_op = 'INSERT' then
    if new.review_month > date_trunc('month', now())::date then
      raise exception 'Cannot review a future month';
    end if;
    if auth.role() is distinct from 'service_role' then
      new.ai_summary := null;         -- clients cannot inject AI text
      new.is_demo := false;
    end if;
  else
    if new.employee_id <> old.employee_id or new.review_month <> old.review_month or new.manager_id <> old.manager_id then
      raise exception 'employee, month and manager of a review cannot be changed';
    end if;
    if auth.role() is distinct from 'service_role' then
      new.ai_summary := old.ai_summary;  -- only the Edge Function may write the AI summary
      new.is_demo := old.is_demo;
      new.created_at := old.created_at;
    end if;
  end if;
  return new;
end $$;

create trigger reviews_validate before insert or update on public.performance_reviews
  for each row execute function public.validate_review();
create trigger reviews_touch before update on public.performance_reviews
  for each row execute function public.touch_updated_at();
