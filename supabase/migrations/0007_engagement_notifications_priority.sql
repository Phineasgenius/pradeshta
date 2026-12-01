-- 0007: duplicate merging, followers, public discussion, notifications,
-- web push subscriptions, and a priority band in issues_ranked. Safe to re-run.

-- ---------------------------------------------------------------
-- 1. "Me too" reports: how many citizens reported the same problem
-- ---------------------------------------------------------------
alter table public.issues add column if not exists report_count integer not null default 1;

-- Citizens following an issue (reporter, duplicate reporters, anyone who taps "Follow")
create table if not exists public.issue_followers (
  issue_id uuid not null references public.issues(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (issue_id, user_id)
);
alter table public.issue_followers enable row level security;
drop policy if exists "Users see own follows" on public.issue_followers;
create policy "Users see own follows" on public.issue_followers
  for select to authenticated using (user_id = auth.uid());

-- Backfill: every reporter follows their own issue
insert into public.issue_followers (issue_id, user_id)
select id, reporter_id from public.issues where reporter_id is not null
on conflict do nothing;

-- ---------------------------------------------------------------
-- 2. Public discussion between citizens and authorities
-- ---------------------------------------------------------------
create table if not exists public.issue_comments (
  id uuid primary key default extensions.uuid_generate_v4(),
  issue_id uuid not null references public.issues(id) on delete cascade,
  author_id uuid references auth.users(id) on delete set null,
  author_name text,
  author_role text not null default 'citizen' check (author_role in ('citizen', 'officer', 'admin')),
  department_id uuid references public.departments(id) on delete set null,
  is_official boolean not null default false,
  body text not null check (char_length(body) between 1 and 1000),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists issue_comments_issue_idx on public.issue_comments (issue_id, created_at);
alter table public.issue_comments enable row level security;
drop policy if exists "Public read visible comments" on public.issue_comments;
create policy "Public read visible comments" on public.issue_comments
  for select using (hidden = false);
grant select on public.issue_comments to anon, authenticated;

-- ---------------------------------------------------------------
-- 3. In-app notifications + web push subscriptions
-- ---------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default extensions.uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  issue_id uuid references public.issues(id) on delete cascade,
  kind text not null,
  title text not null,
  body text,
  url text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
drop policy if exists "Users read own notifications" on public.notifications;
create policy "Users read own notifications" on public.notifications
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "Users mark own notifications read" on public.notifications;
create policy "Users mark own notifications read" on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.push_subscriptions (
  id uuid primary key default extensions.uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
alter table public.push_subscriptions enable row level security;
-- No policies: only the server (service role) reads/writes subscriptions.
drop policy if exists "No direct access" on public.push_subscriptions;
create policy "No direct access" on public.push_subscriptions for select using (false);

-- Realtime for live notification badges / comment threads
do $$ begin
  begin alter publication supabase_realtime add table public.notifications; exception when others then null; end;
  begin alter publication supabase_realtime add table public.issue_comments; exception when others then null; end;
end $$;

-- ---------------------------------------------------------------
-- 4. Smarter duplicate candidates
--    Same category OR a category handled by the same department,
--    within radius, not resolved, nearest first.
-- ---------------------------------------------------------------
create or replace function public.find_duplicate_candidates(
  p_category text,
  p_location extensions.geography,
  p_radius_m integer default 40,
  p_limit integer default 3
) returns table (
  id uuid, category text, description text, photo_url text, status text,
  report_count integer, distance_m double precision, created_at timestamptz
)
language sql stable security definer
set search_path = public, extensions
as $$
  select i.id, i.category, i.description, i.photo_url, i.status, i.report_count,
         st_distance(i.location, p_location) as distance_m, i.created_at
  from public.issues i
  where i.status <> 'resolved'
    and st_dwithin(i.location, p_location, p_radius_m)
    and (
      i.category = p_category
      or exists (
        select 1 from public.departments d
        where p_category = any(d.categories) and i.category = any(d.categories)
      )
    )
  order by (i.category = p_category) desc, st_distance(i.location, p_location)
  limit p_limit;
$$;
revoke execute on function public.find_duplicate_candidates(text, extensions.geography, integer, integer) from public, anon, authenticated;
grant execute on function public.find_duplicate_candidates(text, extensions.geography, integer, integer) to service_role;

-- ---------------------------------------------------------------
-- 5. Priority: community reports count, resolved issues drop out,
--    and a P1-P4 band officers can act on.
-- ---------------------------------------------------------------
drop view if exists public.issues_ranked;
create view public.issues_ranked
with (security_invoker = true) as
with scored as (
  select
    i.*,
    case when i.status = 'resolved' then 0 else
      ((i.severity * 20
        + (i.upvotes - i.downvotes) * 5
        + (greatest(i.report_count, 1) - 1) * 15
        + i.reopened_count * 25
        + case when i.due_at is not null and now() > i.due_at then 30 else 0 end
        + case when i.expected_timeframe = '24h' then 25 when i.expected_timeframe = '3d' then 10 else 0 end
       )::numeric
       + least(50::numeric, extract(epoch from now() - i.created_at) / 86400::numeric * 5::numeric)
      )::integer
    end as priority_score
  from public.issues i
)
select
  s.id, s.reporter_id, s.department_id, s.category, s.severity, s.description,
  s.photo_url, s.location,
  st_y(s.location::geometry) as lat,
  st_x(s.location::geometry) as lng,
  s.address, s.status, s.upvotes, s.downvotes, s.created_at, s.assigned_at,
  s.due_at, s.escalated_at, s.resolved_at, s.verify_deadline, s.reopened_count,
  s.notified_at, s.expected_timeframe, s.secondary_department_ids,
  s.ai_analysis, s.ai_model, s.ai_confidence, s.report_count,
  (now() > s.due_at and s.status <> 'resolved') as is_overdue,
  (s.verify_deadline is not null and now() > s.verify_deadline) as verification_expired,
  s.priority_score,
  case
    when s.status = 'resolved' then 'P4'
    when s.severity = 5 or s.priority_score >= 180 then 'P1'
    when s.priority_score >= 130 then 'P2'
    when s.priority_score >= 80 then 'P3'
    else 'P4'
  end as priority_band
from scored s;

grant select on public.issues_ranked to anon, authenticated, service_role;

notify pgrst, 'reload schema';
