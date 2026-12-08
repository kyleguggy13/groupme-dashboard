-- Recap: richer per-message metadata and one RPC that builds the group's
-- year in review.
--
-- Message text is still never stored. The browser measures length and keeps
-- only allowlisted attachment kinds, who liked, who was mentioned and which
-- message was replied to. Imports made before this migration keep the column
-- defaults, so imports.metrics_version tells the Recap whether those fields
-- are real (2) or missing (1).

alter table public.message_metrics
  add column char_count integer not null default 0 check (char_count >= 0),
  add column word_count integer not null default 0 check (word_count >= 0),
  add column attachment_types text[] not null default '{}',
  add column liked_by text[] not null default '{}',
  add column mentioned_user_ids text[] not null default '{}',
  add column reply_to_message_id text
    check (reply_to_message_id is null or char_length(reply_to_message_id) <= 64);

alter table public.imports
  add column metrics_version smallint not null default 1
    check (metrics_version between 1 and 2);

-- Returns one JSON document with everything the Recap story needs.
-- p_member_id is reserved for the personal recap and is not used yet.
create or replace function public.get_group_recap(
  p_group_id uuid,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_latest_year boolean default false,
  p_member_id text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, private, pg_temp
as $$
declare
  v_tz text;
  v_import uuid;
  v_version smallint;
  v_year integer;
  v_from date;
  v_to date;
  v_prev_from date;
  v_prev_to date;
  v_min_messages constant integer := 25;
  v_result jsonb;
begin
  if not (select private.is_group_member(p_group_id)) then
    raise exception 'Not a member of this group.' using errcode = '42501';
  end if;

  select g.timezone, g.active_import_id, coalesce(i.metrics_version, 1)
    into v_tz, v_import, v_version
  from public.groups g
  left join public.imports i on i.id = g.active_import_id
  where g.id = p_group_id;

  -- Same window semantics as the other dashboard RPCs: bounds are local dates.
  if p_latest_year then
    select max(y.year) into v_year from public.get_available_years(p_group_id) y;
    v_year := coalesce(v_year, extract(year from now())::integer);
    v_from := make_date(v_year, 1, 1);
    v_to := make_date(v_year, 12, 31);
  else
    v_from := (p_from at time zone 'UTC')::date;
    v_to := (p_to at time zone 'UTC')::date;
  end if;

  -- Year-over-year comparison only makes sense for a whole calendar year.
  if v_from is not null and v_to is not null
     and v_from = make_date(extract(year from v_from)::integer, 1, 1)
     and v_to = make_date(extract(year from v_from)::integer, 12, 31) then
    v_year := extract(year from v_from)::integer;
    v_prev_from := make_date(v_year - 1, 1, 1);
    v_prev_to := make_date(v_year - 1, 12, 31);
  else
    v_year := null;
  end if;

  with members as materialized (
    select s.source_user_id as id, coalesce(s.display_name_override, s.latest_export_name) as name
    from public.source_members s
    where s.group_id = p_group_id and not s.is_excluded
  ), msgs as materialized (
    select
      m.source_message_id,
      m.source_user_id as uid,
      m.favorite_count,
      m.reaction_counts,
      m.word_count,
      m.attachment_types,
      m.liked_by,
      m.mentioned_user_ids,
      m.reply_to_message_id,
      (m.occurred_at at time zone v_tz) as local_ts,
      (m.occurred_at at time zone v_tz)::date as local_date
    from public.message_metrics m
    join members mb on mb.id = m.source_user_id
    where m.group_id = p_group_id
      and m.import_id = v_import
      -- Coarse UTC bounds so the (group_id, import_id, occurred_at) index applies;
      -- the exact local-date filter follows.
      and (v_from is null or m.occurred_at >= (v_from - 1)::timestamp at time zone 'UTC')
      and (v_to is null or m.occurred_at < (v_to + 2)::timestamp at time zone 'UTC')
      and (v_from is null or (m.occurred_at at time zone v_tz)::date >= v_from)
      and (v_to is null or (m.occurred_at at time zone v_tz)::date <= v_to)
  ), per_member as (
    select
      m.uid,
      count(*)::bigint as messages,
      coalesce(sum(m.favorite_count), 0)::bigint as likes,
      count(*) filter (where extract(hour from m.local_ts) < 5)::bigint as night,
      count(*) filter (where extract(hour from m.local_ts) between 5 and 7)::bigint as early,
      count(*) filter (where m.attachment_types && array['image','linked_image','video'])::bigint as media,
      coalesce(sum(m.word_count), 0)::bigint as words
    from msgs m
    group by m.uid
  ), days as (
    select m.local_date, count(*)::bigint as messages
    from msgs m
    group by m.local_date
  ), islands as (
    select d.local_date, d.local_date - (row_number() over (order by d.local_date))::integer as grp
    from days d
  ), streak as (
    select count(*)::integer as days, min(i.local_date) as start_date, max(i.local_date) as end_date
    from islands i
    group by i.grp
    order by count(*) desc, min(i.local_date) desc
    limit 1
  ), reaction_totals as (
    select r.key, sum((r.value)::bigint)::bigint as total
    from msgs m
    cross join lateral jsonb_each_text(m.reaction_counts) r
    group by r.key
  ), likes_given as (
    select liker, m.uid as author, count(*)::bigint as likes
    from msgs m
    cross join lateral unnest(m.liked_by) as liker
    where v_version >= 2
      and liker <> m.uid
      and liker in (select id from members)
    group by liker, m.uid
  ), mentions as (
    select mentioned, count(*)::bigint as total
    from msgs m
    cross join lateral unnest(m.mentioned_user_ids) as mentioned
    where v_version >= 2
      and mentioned <> m.uid
      and mentioned in (select id from members)
    group by mentioned
  ), replies as (
    select t.source_user_id as target, count(*)::bigint as total
    from msgs m
    join public.message_metrics t
      on t.import_id = v_import
     and t.source_message_id = m.reply_to_message_id
    where v_version >= 2
      and m.reply_to_message_id is not null
      and t.source_user_id <> m.uid
      and t.source_user_id in (select id from members)
    group by t.source_user_id
  )
  select jsonb_build_object(
    'metrics_version', v_version,
    'year', v_year,
    'totals', (
      select jsonb_build_object(
        'messages', count(*),
        'likes', coalesce(sum(m.favorite_count), 0),
        'reactions', coalesce((select sum(total) from reaction_totals), 0),
        'active_days', count(distinct m.local_date),
        'members', count(distinct m.uid),
        'words', coalesce(sum(m.word_count), 0),
        'photos', count(*) filter (where m.attachment_types && array['image','linked_image']),
        'videos', count(*) filter (where 'video' = any(m.attachment_types))
      )
      from msgs m
    ),
    'previous_totals', case when v_prev_from is null then null else (
      select case when coalesce(sum(d.message_count), 0) = 0 then null else jsonb_build_object(
        'messages', sum(d.message_count),
        'likes', sum(d.favorite_count)
      ) end
      from public.daily_member_metrics d
      join members mb on mb.id = d.source_user_id
      where d.group_id = p_group_id
        and d.import_id = v_import
        and d.local_date between v_prev_from and v_prev_to
    ) end,
    'by_month', coalesce((
      select jsonb_agg(jsonb_build_object('month', to_char(x.month, 'YYYY-MM-DD'), 'messages', x.messages) order by x.month)
      from (
        select date_trunc('month', m.local_date::timestamp)::date as month, count(*)::bigint as messages
        from msgs m
        group by 1
      ) x
    ), '[]'::jsonb),
    'by_weekday', (
      select jsonb_agg(coalesce(c.messages, 0) order by s.dow)
      from generate_series(1, 7) s(dow)
      left join (
        select extract(isodow from m.local_date)::integer as dow, count(*)::bigint as messages
        from msgs m group by 1
      ) c on c.dow = s.dow
    ),
    'by_hour', (
      select jsonb_agg(coalesce(c.messages, 0) order by s.hour)
      from generate_series(0, 23) s(hour)
      left join (
        select extract(hour from m.local_ts)::integer as hour, count(*)::bigint as messages
        from msgs m group by 1
      ) c on c.hour = s.hour
    ),
    'busiest_day', (
      select jsonb_build_object('date', to_char(d.local_date, 'YYYY-MM-DD'), 'messages', d.messages)
      from days d
      order by d.messages desc, d.local_date
      limit 1
    ),
    'longest_streak', (
      select jsonb_build_object('days', s.days, 'start', to_char(s.start_date, 'YYYY-MM-DD'), 'end', to_char(s.end_date, 'YYYY-MM-DD'))
      from streak s
    ),
    'top_messages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'member_id', x.uid, 'display_name', x.name,
        'date', to_char(x.local_date, 'YYYY-MM-DD'),
        'likes', x.favorite_count,
        'words', x.word_count,
        'attachment_types', to_jsonb(x.attachment_types)
      ) order by x.favorite_count desc, x.local_ts)
      from (
        select m.*, mb.name
        from msgs m
        join members mb on mb.id = m.uid
        where m.favorite_count > 0
        order by m.favorite_count desc, m.local_ts
        limit 3
      ) x
    ), '[]'::jsonb),
    'top_reactions', coalesce((
      select jsonb_agg(jsonb_build_object('key', x.key, 'count', x.total) order by x.total desc, x.key)
      from (select * from reaction_totals order by total desc, key limit 5) x
    ), '[]'::jsonb),
    'top_posters', coalesce((
      select jsonb_agg(jsonb_build_object('member_id', x.uid, 'display_name', x.name, 'messages', x.messages, 'likes', x.likes) order by x.messages desc, x.name)
      from (
        select p.*, mb.name
        from per_member p join members mb on mb.id = p.uid
        order by p.messages desc, mb.name
        limit 3
      ) x
    ), '[]'::jsonb),
    'most_loved', (
      select jsonb_build_object('member_id', p.uid, 'display_name', mb.name, 'messages', p.messages, 'likes', p.likes,
        'rate', round(p.likes::numeric / p.messages, 2))
      from per_member p join members mb on mb.id = p.uid
      where p.messages >= v_min_messages and p.likes > 0
      order by p.likes::numeric / p.messages desc, p.messages desc
      limit 1
    ),
    'night_owl', (
      select jsonb_build_object('member_id', p.uid, 'display_name', mb.name, 'messages', p.night,
        'share', round(p.night::numeric / p.messages, 3))
      from per_member p join members mb on mb.id = p.uid
      where p.messages >= v_min_messages and p.night > 0
      order by p.night::numeric / p.messages desc, p.night desc
      limit 1
    ),
    'early_bird', (
      select jsonb_build_object('member_id', p.uid, 'display_name', mb.name, 'messages', p.early,
        'share', round(p.early::numeric / p.messages, 3))
      from per_member p join members mb on mb.id = p.uid
      where p.messages >= v_min_messages and p.early > 0
      order by p.early::numeric / p.messages desc, p.early desc
      limit 1
    ),
    'biggest_fan', (
      select jsonb_build_object(
        'fan', jsonb_build_object('member_id', l.liker, 'display_name', f.name),
        'idol', jsonb_build_object('member_id', l.author, 'display_name', a.name),
        'likes', l.likes)
      from likes_given l
      join members f on f.id = l.liker
      join members a on a.id = l.author
      order by l.likes desc, f.name, a.name
      limit 1
    ),
    'best_duo', (
      select jsonb_build_object(
        'a', jsonb_build_object('member_id', d.a, 'display_name', ma.name),
        'b', jsonb_build_object('member_id', d.b, 'display_name', mb2.name),
        'likes', d.likes)
      from (
        select least(l.liker, l.author) as a, greatest(l.liker, l.author) as b, sum(l.likes)::bigint as likes,
               count(*) as directions
        from likes_given l
        group by 1, 2
      ) d
      join members ma on ma.id = d.a
      join members mb2 on mb2.id = d.b
      where d.directions = 2
      order by d.likes desc, ma.name, mb2.name
      limit 1
    ),
    'photographer', case when v_version >= 2 then (
      select jsonb_build_object('member_id', p.uid, 'display_name', mb.name, 'count', p.media)
      from per_member p join members mb on mb.id = p.uid
      where p.media > 0
      order by p.media desc, mb.name
      limit 1
    ) end,
    'wordsmith', case when v_version >= 2 then (
      select jsonb_build_object('member_id', p.uid, 'display_name', mb.name,
        'avg_words', round(p.words::numeric / p.messages, 1))
      from per_member p join members mb on mb.id = p.uid
      where p.messages >= v_min_messages and p.words > 0
      order by p.words::numeric / p.messages desc, mb.name
      limit 1
    ) end,
    'most_mentioned', (
      select jsonb_build_object('member_id', x.mentioned, 'display_name', mb.name, 'count', x.total)
      from mentions x join members mb on mb.id = x.mentioned
      order by x.total desc, mb.name
      limit 1
    ),
    'most_replied_to', (
      select jsonb_build_object('member_id', x.target, 'display_name', mb.name, 'count', x.total)
      from replies x join members mb on mb.id = x.target
      order by x.total desc, mb.name
      limit 1
    ),
    'eras', coalesce((
      select jsonb_agg(jsonb_build_object(
        'date', to_char(h.occurred_at at time zone v_tz, 'YYYY-MM-DD'),
        'name', h.display_value,
        'actor', h.actor_name
      ) order by h.occurred_at)
      from public.get_group_history(
        p_group_id,
        case when v_from is null then null else v_from::timestamp at time zone v_tz end,
        case when v_to is null then null else (v_to + 1)::timestamp at time zone v_tz end
      ) h
      where h.event_type = 'group.name_change' and h.display_value is not null
    ), '[]'::jsonb)
  )
  into v_result;

  return v_result;
end;
$$;

revoke all on function public.get_group_recap(uuid, timestamptz, timestamptz, boolean, text) from public;
grant execute on function public.get_group_recap(uuid, timestamptz, timestamptz, boolean, text) to authenticated;
