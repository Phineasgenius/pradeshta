-- 0008: auto-assignment of officers + multi-level escalation
-- Already applied to the live Supabase project (yxxuimkcjuwfgdnjaame); committed here to keep the repo in sync.

alter table public.profiles
  add column if not exists on_duty boolean not null default true,
  add column if not exists last_assigned_at timestamptz;

alter table public.issues
  add column if not exists assigned_officer_id uuid references public.profiles(id) on delete set null,
  add column if not exists officer_assigned_at timestamptz,
  add column if not exists escalation_level int not null default 0,
  add column if not exists escalation_updated_at timestamptz;

create index if not exists issues_assigned_officer_idx on public.issues(assigned_officer_id) where status <> 'resolved';
create index if not exists issues_open_due_idx on public.issues(due_at) where status <> 'resolved';

create table if not exists public.escalation_levels (
  level int primary key check (level >= 1),
  authority_name text not null,
  authority_type text not null check (authority_type in ('dept_head','admin','external')),
  hours_after_previous int not null check (hours_after_previous >= 0),
  contact_email text
);

insert into public.escalation_levels (level, authority_name, authority_type, hours_after_previous, contact_email) values
  (1, 'Department Head',                          'dept_head', 0,   null),
  (2, 'Municipal Commissioner',                   'admin',     24,  null),
  (3, 'District Collector / Deputy Commissioner', 'external',  72,  null),
  (4, 'State Public Grievance Cell',              'external',  168, null)
on conflict (level) do nothing;

create table if not exists public.escalation_log (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references public.issues(id) on delete cascade,
  level int not null,
  authority_name text not null,
  authority_type text not null,
  contact_email text,
  notified_user_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  emailed_at timestamptz
);
create index if not exists escalation_log_issue_idx on public.escalation_log(issue_id);
create index if not exists escalation_log_pending_email_idx on public.escalation_log(created_at)
  where emailed_at is null and contact_email is not null;

alter table public.escalation_levels enable row level security;
alter table public.escalation_log enable row level security;
create policy escalation_levels_read on public.escalation_levels for select to anon, authenticated using (true);
create policy escalation_log_read on public.escalation_log for select to anon, authenticated using (true);
revoke all on public.escalation_levels, public.escalation_log from anon, authenticated;
grant select (level, authority_name, authority_type, hours_after_previous) on public.escalation_levels to anon, authenticated;
grant select (id, issue_id, level, authority_name, created_at) on public.escalation_log to anon, authenticated;
grant all on public.escalation_levels, public.escalation_log to service_role;

create or replace function public.assign_officer(p_issue_id uuid)
returns uuid language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare v_issue record; v_officer uuid;
begin
  select id, department_id, status, category, assigned_officer_id into v_issue from public.issues where id = p_issue_id;
  if not found or v_issue.department_id is null or v_issue.status = 'resolved' then return null; end if;
  if v_issue.assigned_officer_id is not null then return v_issue.assigned_officer_id; end if;
  perform pg_advisory_xact_lock(hashtext('assign:' || v_issue.department_id::text));
  select p.id into v_officer from public.profiles p
  where p.department_id = v_issue.department_id and p.role in ('officer','dept_admin')
    and p.approval_status = 'approved' and p.on_duty
  order by (p.role = 'officer') desc,
           (select count(*) from public.issues i where i.assigned_officer_id = p.id and i.status in ('assigned','in_progress','reopened')) asc,
           p.last_assigned_at asc nulls first, p.created_at asc
  limit 1;
  if v_officer is null then return null; end if;
  update public.issues set assigned_officer_id = v_officer, officer_assigned_at = now() where id = p_issue_id and assigned_officer_id is null;
  update public.profiles set last_assigned_at = now() where id = v_officer;
  insert into public.status_history (issue_id, status, note) values (p_issue_id, v_issue.status, 'Auto-assigned to a field officer');
  insert into public.notifications (user_id, issue_id, kind, title, body, url)
  values (v_officer, p_issue_id, 'assignment', 'New issue assigned to you',
          format('A %s issue has been assigned to you.', coalesce(v_issue.category, 'civic')), '/officer/issues/' || p_issue_id);
  return v_officer;
end; $$;

create or replace function public.assign_pending(p_limit int default 50)
returns int language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare v_id uuid; v_count int := 0;
begin
  update public.issues i set assigned_officer_id = null, officer_assigned_at = null
  where i.status in ('assigned','in_progress','reopened') and i.assigned_officer_id is not null
    and not exists (select 1 from public.profiles p where p.id = i.assigned_officer_id and p.on_duty
      and p.role in ('officer','dept_admin') and p.approval_status = 'approved' and p.department_id = i.department_id);
  for v_id in select id from public.issues
    where department_id is not null and assigned_officer_id is null and status in ('assigned','in_progress','reopened')
    order by due_at nulls last limit p_limit
  loop
    if public.assign_officer(v_id) is not null then v_count := v_count + 1; end if;
  end loop;
  return v_count;
end; $$;

create or replace function public.issues_auto_assign()
returns trigger language plpgsql security definer set search_path to 'public', 'extensions' as $$
begin perform public.assign_officer(new.id); return null; end; $$;

create or replace function public.issues_reassign_on_dept_change()
returns trigger language plpgsql security definer set search_path to 'public', 'extensions' as $$
begin
  update public.issues set assigned_officer_id = null, officer_assigned_at = null where id = new.id;
  perform public.assign_officer(new.id);
  return null;
end; $$;

drop trigger if exists issues_auto_assign on public.issues;
create trigger issues_auto_assign after insert on public.issues
  for each row when (new.department_id is not null and new.assigned_officer_id is null)
  execute function public.issues_auto_assign();

drop trigger if exists issues_reassign_on_dept_change on public.issues;
create trigger issues_reassign_on_dept_change after update of department_id on public.issues
  for each row when (old.department_id is distinct from new.department_id and new.department_id is not null)
  execute function public.issues_reassign_on_dept_change();

create or replace function public.escalate_overdue(p_limit int default 50)
returns int language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare r record; v_users uuid[]; v_dept_email text; v_email text; v_count int := 0;
begin
  for r in
    select i.id, i.status, i.category, i.department_id, i.reporter_id, i.assigned_officer_id,
           l.level as next_level, l.authority_name, l.authority_type, l.contact_email
    from public.issues i
    join public.escalation_levels l on l.level = i.escalation_level + 1
    where i.status not in ('resolved','pending_verification') and i.due_at is not null and now() > i.due_at
      and now() >= (case when i.escalation_level = 0 then i.due_at
                         else coalesce(i.escalation_updated_at, i.escalated_at, i.due_at) end)
                   + make_interval(hours => l.hours_after_previous)
    order by i.due_at limit p_limit for update of i skip locked
  loop
    v_users := '{}'::uuid[]; v_dept_email := null;
    if r.authority_type = 'dept_head' then
      select coalesce(array_agg(p.id), '{}'::uuid[]) into v_users from public.profiles p
        where p.role = 'dept_admin' and p.department_id = r.department_id and p.approval_status = 'approved';
      select d.contact_email into v_dept_email from public.departments d where d.id = r.department_id;
    elsif r.authority_type = 'admin' then
      select coalesce(array_agg(p.id), '{}'::uuid[]) into v_users from public.profiles p
        where p.role = 'admin' and p.approval_status = 'approved';
    end if;
    v_email := coalesce(r.contact_email, v_dept_email);

    update public.issues set escalation_level = r.next_level, escalation_updated_at = now(),
      escalated_at = coalesce(escalated_at, now()) where id = r.id;
    insert into public.status_history (issue_id, status, note)
      values (r.id, r.status, format('Escalated (level %s) to %s: resolution time exceeded', r.next_level, r.authority_name));
    insert into public.escalation_log (issue_id, level, authority_name, authority_type, contact_email, notified_user_ids)
      values (r.id, r.next_level, r.authority_name, r.authority_type, v_email, v_users);

    insert into public.notifications (user_id, issue_id, kind, title, body, url)
    select u, r.id, 'escalation', 'Overdue issue escalated to you',
      format('A %s issue passed its deadline and reached level %s (%s).', coalesce(r.category,'civic'), r.next_level, r.authority_name),
      '/officer/issues/' || r.id from unnest(v_users) as u;

    if r.assigned_officer_id is not null and not (r.assigned_officer_id = any(v_users)) then
      insert into public.notifications (user_id, issue_id, kind, title, body, url)
      values (r.assigned_officer_id, r.id, 'escalation', 'Your issue was escalated',
              format('This overdue issue has been escalated to %s.', r.authority_name), '/officer/issues/' || r.id);
    end if;

    insert into public.notifications (user_id, issue_id, kind, title, body, url)
    select distinct u, r.id, 'escalation', 'Your issue was escalated',
      format('It was overdue, so it has been escalated to %s.', r.authority_name), '/issues/' || r.id
    from (select r.reporter_id as u union select f.user_id from public.issue_followers f where f.issue_id = r.id) t
    where u is not null;

    v_count := v_count + 1;
  end loop;
  return v_count;
end; $$;

create or replace function public.run_sweep(p_limit integer default 50)
returns integer language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare v_count int := 0; v_id uuid;
begin
  v_count := v_count + public.assign_pending(p_limit);
  v_count := v_count + public.escalate_overdue(p_limit);
  for v_id in select id from public.issues
    where status = 'pending_verification' and verify_deadline is not null and now() > verify_deadline
    order by verify_deadline limit p_limit
  loop
    perform public.refresh_issue(v_id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end; $$;

revoke all on function public.assign_officer(uuid) from public, anon, authenticated;
revoke all on function public.assign_pending(int) from public, anon, authenticated;
revoke all on function public.escalate_overdue(int) from public, anon, authenticated;
revoke all on function public.issues_auto_assign() from public, anon, authenticated;
revoke all on function public.issues_reassign_on_dept_change() from public, anon, authenticated;
grant execute on function public.assign_officer(uuid) to service_role;
grant execute on function public.assign_pending(int) to service_role;
grant execute on function public.escalate_overdue(int) to service_role;

update public.issues set escalation_level = 1, escalation_updated_at = escalated_at
  where escalated_at is not null and escalation_level = 0;
select public.assign_pending(200);
