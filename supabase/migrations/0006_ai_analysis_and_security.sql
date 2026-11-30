-- 0006: AI analysis storage + security hardening
-- Safe to re-run.

-- ---------------------------------------------------------------
-- 1. AI analysis columns
-- ---------------------------------------------------------------
alter table public.issues
  add column if not exists ai_analysis jsonb,
  add column if not exists ai_model text,
  add column if not exists ai_confidence real;

alter table public.status_history
  add column if not exists ai_verification jsonb;

-- Recreate the ranked view so it carries the new columns, and make it
-- respect the caller's RLS (security_invoker) instead of the owner's.
drop view if exists public.issues_ranked;
create view public.issues_ranked
with (security_invoker = true) as
select
  i.id, i.reporter_id, i.department_id, i.category, i.severity, i.description,
  i.photo_url, i.location,
  st_y(i.location::geometry) as lat,
  st_x(i.location::geometry) as lng,
  i.address, i.status, i.upvotes, i.downvotes, i.created_at, i.assigned_at,
  i.due_at, i.escalated_at, i.resolved_at, i.verify_deadline, i.reopened_count,
  i.notified_at, i.expected_timeframe, i.secondary_department_ids,
  i.ai_analysis, i.ai_model, i.ai_confidence,
  (now() > i.due_at and i.status <> 'resolved') as is_overdue,
  (i.verify_deadline is not null and now() > i.verify_deadline) as verification_expired,
  ((i.severity * 20 + (i.upvotes - i.downvotes) * 5 + i.reopened_count * 25
    + case when i.due_at is not null and now() > i.due_at then 30 else 0 end
    + case when i.expected_timeframe = '24h' then 25
           when i.expected_timeframe = '3d' then 10 else 0 end)::numeric
   + least(50::numeric, extract(epoch from now() - i.created_at) / 86400::numeric * 5::numeric)
  )::integer as priority_score
from public.issues i;

grant select on public.issues_ranked to anon, authenticated, service_role;

-- ---------------------------------------------------------------
-- 2. Security hardening
-- ---------------------------------------------------------------

-- Passcodes in app_config must never be readable by the public API.
drop policy if exists "Public read config" on public.app_config;
create policy "Public read config" on public.app_config
  for select using (key not in ('master_officer_token', 'admin_access_code'));

-- Officer registration tokens: server-only (service role bypasses RLS).
drop policy if exists "Public read department_tokens" on public.department_tokens;

-- Anyone could update any issue (status, severity...). All writes go
-- through the API with the service role, so remove the open policies.
drop policy if exists "Public update issues" on public.issues;
drop policy if exists "Public create issues" on public.issues;
drop policy if exists "Public insert issues" on public.issues;
create policy "Users create own issues" on public.issues
  for insert to authenticated with check (reporter_id = auth.uid());

-- system_state is server-only; explicit deny-all keeps the linter quiet.
drop policy if exists "No direct access" on public.system_state;
create policy "No direct access" on public.system_state for select using (false);

-- Internal SECURITY DEFINER functions: only the server may call them.
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('check_spam','find_duplicate','find_reopenable','handle_new_user',
                        'issues_after_insert','issues_before_insert','issues_before_update',
                        'refresh_issue','route_to_department','run_sweep','update_vote_counts')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    execute format('alter function %s set search_path = public, extensions', f.sig);
  end loop;
end $$;

notify pgrst, 'reload schema';
