-- Visit log: which pages signed-in members open, for the group owner.
--
-- The site writes one row each time a signed-in member opens a page in the
-- dashboard: who (their account and, when linked, their GroupMe member), the
-- page path (no query string) and the time. Members can only log their own
-- visits, and only through log_page_visit(), which fills in who they are from
-- their session. Only the group owner can read the log, through the table or
-- get_page_visit_report().

create table public.page_visits (
  id bigint generated always as identity primary key,
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  source_member_id text,
  path text not null check (char_length(path) between 1 and 300 and left(path, 1) = '/'),
  visited_at timestamptz not null default now()
);

create index page_visits_group_time_idx on public.page_visits(group_id, visited_at desc);
create index page_visits_user_time_idx on public.page_visits(user_id, visited_at desc);

alter table public.page_visits enable row level security;

-- Owner reads. There are no write policies: rows come from log_page_visit().
create policy page_visits_read_owner on public.page_visits for select to authenticated
  using (private.has_group_role(group_id, array['owner']::public.member_role[]));

revoke all on table public.page_visits from anon;
revoke insert, update, delete on table public.page_visits from authenticated;

-- Records the caller opening a page. Quietly does nothing for someone without
-- active access, and skips a repeat of the same page within 30 seconds (a
-- refresh, or React running the effect twice).
create or replace function public.log_page_visit(p_path text)
returns void
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_group uuid;
  v_member text;
  v_path text;
begin
  if v_user is null then
    return;
  end if;

  v_path := split_part(split_part(coalesce(p_path, ''), '?', 1), '#', 1);
  if v_path = '' or left(v_path, 1) <> '/' then
    return;
  end if;
  if char_length(v_path) > 1 then
    v_path := rtrim(v_path, '/');
    if v_path = '' then v_path := '/'; end if;
  end if;
  v_path := left(v_path, 300);

  select m.group_id, m.source_member_id into v_group, v_member
  from public.memberships m
  where m.user_id = v_user and m.status = 'active'
  order by m.created_at
  limit 1;
  if v_group is null then
    return;
  end if;

  if exists (
    select 1 from public.page_visits v
    where v.user_id = v_user and v.path = v_path and v.visited_at > now() - interval '30 seconds'
  ) then
    return;
  end if;

  insert into public.page_visits(group_id, user_id, source_member_id, path)
    values (v_group, v_user, v_member, v_path);
end;
$$;

-- The owner's view of the log for the last p_days days: totals, every active
-- member (including people with no visits) with their visit count, last visit
-- and top pages, the most opened pages, and the 50 latest visits.
create or replace function public.get_page_visit_report(p_group_id uuid, p_days integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, private, pg_temp
as $$
declare
  v_days integer := least(greatest(coalesce(p_days, 30), 1), 365);
  v_since timestamptz;
  v_result jsonb;
begin
  if not (select private.has_group_role(p_group_id, array['owner']::public.member_role[])) then
    raise exception 'Only the group owner can see the visit log.' using errcode = '42501';
  end if;
  v_since := now() - make_interval(days => v_days);

  with people as (
    select
      m.user_id,
      m.source_member_id,
      m.role,
      coalesce(nullif(p.display_name, ''), s.display_name_override, s.latest_export_name, 'Member') as name
    from public.memberships m
    left join public.profiles p on p.id = m.user_id
    left join public.source_members s on s.group_id = m.group_id and s.source_user_id = m.source_member_id
    where m.group_id = p_group_id and m.status = 'active'
  ),
  names as (
    select m.user_id,
      coalesce(nullif(p.display_name, ''), s.display_name_override, s.latest_export_name, 'Member') as name
    from public.memberships m
    left join public.profiles p on p.id = m.user_id
    left join public.source_members s on s.group_id = m.group_id and s.source_user_id = m.source_member_id
    where m.group_id = p_group_id
  ),
  recent_window as (
    select v.user_id, v.path, v.visited_at
    from public.page_visits v
    where v.group_id = p_group_id and v.visited_at >= v_since
  ),
  per_person as (
    select w.user_id, count(*) as visits, max(w.visited_at) as last_visit
    from recent_window w
    group by w.user_id
  ),
  last_ever as (
    select v.user_id, max(v.visited_at) as last_visit
    from public.page_visits v
    where v.group_id = p_group_id
    group by v.user_id
  ),
  person_pages as (
    select w.user_id, w.path, count(*) as visits, max(w.visited_at) as last_visit,
      row_number() over (partition by w.user_id order by count(*) desc, max(w.visited_at) desc, w.path) as rn
    from recent_window w
    group by w.user_id, w.path
  ),
  page_totals as (
    select w.path, count(*) as visits, count(distinct w.user_id) as people
    from recent_window w
    group by w.path
  )
  select jsonb_build_object(
    'days', v_days,
    'since', v_since,
    'total_visits', (select count(*) from recent_window),
    'active_people', (select count(*) from per_person),
    'member_count', (select count(*) from people),
    'people', coalesce((
      select jsonb_agg(jsonb_build_object(
        'user_id', pe.user_id,
        'name', pe.name,
        'role', pe.role,
        'source_member_id', pe.source_member_id,
        'visits', coalesce(pp.visits, 0),
        'last_visit', le.last_visit,
        'top_pages', coalesce((
          select jsonb_agg(jsonb_build_object('path', x.path, 'visits', x.visits) order by x.rn)
          from person_pages x where x.user_id = pe.user_id and x.rn <= 3
        ), '[]'::jsonb)
      ) order by le.last_visit desc nulls last, pe.name)
      from people pe
      left join per_person pp on pp.user_id = pe.user_id
      left join last_ever le on le.user_id = pe.user_id
    ), '[]'::jsonb),
    'pages', coalesce((
      select jsonb_agg(jsonb_build_object('path', t.path, 'visits', t.visits, 'people', t.people) order by t.visits desc, t.path)
      from (select * from page_totals order by visits desc, path limit 10) t
    ), '[]'::jsonb),
    'recent', coalesce((
      select jsonb_agg(jsonb_build_object('user_id', r.user_id, 'name', coalesce(n.name, 'Former member'), 'path', r.path, 'visited_at', r.visited_at) order by r.visited_at desc)
      from (
        select v.user_id, v.path, v.visited_at
        from public.page_visits v
        where v.group_id = p_group_id
        order by v.visited_at desc
        limit 50
      ) r
      left join names n on n.user_id = r.user_id
    ), '[]'::jsonb)
  )
  into v_result;

  return v_result;
end;
$$;

revoke all on function public.log_page_visit(text) from public, anon;
revoke all on function public.get_page_visit_report(uuid, integer) from public, anon;
grant execute on function public.log_page_visit(text) to authenticated;
grant execute on function public.get_page_visit_report(uuid, integer) to authenticated;
