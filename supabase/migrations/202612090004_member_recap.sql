-- Recap: a personal Recap for each member.
--
-- get_member_recap builds one member's story for a period: their messages and
-- share of the chat, rank, rhythm, streak, most-liked messages, the likes and
-- reactions their messages got, who likes them most and who they like most,
-- mentions and replies. It reads the same tables as get_group_recap and needs
-- no re-import. Fields that come from likers, mentions, replies, length and
-- attachments are empty for imports made before metrics_version 2.
--
-- Who can see what: a member can load only the GroupMe member linked to their
-- own account. Owners and admins can load any member, to preview a Recap.
-- With no p_member_id the caller's own linked member is used.

create or replace function public.get_member_recap(
  p_group_id uuid,
  p_member_id text default null,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_latest_year boolean default false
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
  v_own text;
  v_member text;
  v_name text;
  v_result jsonb;
begin
  if not (select private.is_group_member(p_group_id)) then
    raise exception 'Not a member of this group.' using errcode = '42501';
  end if;

  select m.source_member_id into v_own
  from public.memberships m
  where m.group_id = p_group_id and m.user_id = (select auth.uid()) and m.status = 'active';

  v_member := coalesce(p_member_id, v_own);
  if v_member is null then
    raise exception 'Your GroupMe account is not linked yet.' using errcode = 'P0002';
  end if;
  if v_member is distinct from v_own
     and not (select private.has_group_role(p_group_id, array['owner','admin']::public.member_role[])) then
    raise exception 'You can only see your own Recap.' using errcode = '42501';
  end if;

  select coalesce(s.display_name_override, s.latest_export_name) into v_name
  from public.source_members s
  where s.group_id = p_group_id and s.source_user_id = v_member and not s.is_excluded;
  if v_name is null then
    raise exception 'That GroupMe member is not in this group.' using errcode = 'P0002';
  end if;

  select g.timezone, g.active_import_id, coalesce(i.metrics_version, 1)
    into v_tz, v_import, v_version
  from public.groups g
  left join public.imports i on i.id = g.active_import_id
  where g.id = p_group_id;

  -- Same window semantics as get_group_recap: bounds are local dates.
  if p_latest_year then
    select max(y.year) into v_year from public.get_available_years(p_group_id) y;
    v_year := coalesce(v_year, extract(year from now())::integer);
    v_from := make_date(v_year, 1, 1);
    v_to := make_date(v_year, 12, 31);
  else
    v_from := (p_from at time zone 'UTC')::date;
    v_to := (p_to at time zone 'UTC')::date;
  end if;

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
      and (v_from is null or m.occurred_at >= (v_from - 1)::timestamp at time zone 'UTC')
      and (v_to is null or m.occurred_at < (v_to + 2)::timestamp at time zone 'UTC')
      and (v_from is null or (m.occurred_at at time zone v_tz)::date >= v_from)
      and (v_to is null or (m.occurred_at at time zone v_tz)::date <= v_to)
  ), mine as materialized (
    select * from msgs m where m.uid = v_member
  ), per_member as (
    select m.uid, count(*)::bigint as messages, coalesce(sum(m.favorite_count), 0)::bigint as likes
    from msgs m
    group by m.uid
  ), ranked as (
    select p.uid,
      rank() over (order by p.messages desc) as message_rank,
      rank() over (order by p.likes desc) as like_rank
    from per_member p
  ), days as (
    select m.local_date, count(*)::bigint as messages
    from mine m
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
  ), all_reactions as (
    select r.key, sum((r.value)::bigint)::bigint as total
    from mine m
    cross join lateral jsonb_each_text(m.reaction_counts) r
    group by r.key
  ), reaction_totals as (
    -- Emoji reactions only. A plain like is stored as "Like" ("emoji" in older imports).
    select a.key, a.total
    from all_reactions a
    where a.key not in ('Like', 'emoji')
  ), fans as (
    -- Who liked this member's messages. liked_by is GroupMe's favorited_by, so it
    -- includes everyone who reacted, like every other "likes" count in the app.
    select liker, count(*)::bigint as likes
    from mine m
    cross join lateral unnest(m.liked_by) as liker
    where v_version >= 2
      and liker <> v_member
      and liker in (select id from members)
    group by liker
  ), liked as (
    -- Whose messages this member liked.
    select m.uid as author, count(*)::bigint as likes
    from msgs m
    where v_version >= 2
      and m.uid <> v_member
      and v_member = any(m.liked_by)
    group by m.uid
  ), replied_to as (
    -- Whom this member replied to.
    select t.source_user_id as target, count(*)::bigint as total
    from mine m
    join public.message_metrics t
      on t.import_id = v_import
     and t.source_message_id = m.reply_to_message_id
    where v_version >= 2
      and m.reply_to_message_id is not null
      and t.source_user_id <> v_member
      and t.source_user_id in (select id from members)
    group by t.source_user_id
  )
  select jsonb_build_object(
    'metrics_version', v_version,
    'year', v_year,
    'member', jsonb_build_object('member_id', v_member, 'display_name', v_name),
    'totals', (
      select jsonb_build_object(
        'messages', count(*),
        'likes', coalesce(sum(m.favorite_count), 0),
        'plain_likes', coalesce((select sum(a.total) from all_reactions a where a.key in ('Like', 'emoji')), 0),
        'reactions', coalesce((select sum(total) from reaction_totals), 0),
        'active_days', count(distinct m.local_date),
        'words', coalesce(sum(m.word_count), 0),
        'photos', count(*) filter (where m.attachment_types && array['image','linked_image']),
        'videos', count(*) filter (where 'video' = any(m.attachment_types)),
        'night', count(*) filter (where extract(hour from m.local_ts) < 5),
        'early', count(*) filter (where extract(hour from m.local_ts) between 5 and 7),
        'likes_given', coalesce((select sum(l.likes) from liked l), 0),
        'mentions', case when v_version >= 2 then (
          select count(*) from msgs o where o.uid <> v_member and v_member = any(o.mentioned_user_ids)
        ) else 0 end,
        'replies', case when v_version >= 2 then (
          select count(*)
          from msgs o
          join public.message_metrics t
            on t.import_id = v_import
           and t.source_message_id = o.reply_to_message_id
          where o.reply_to_message_id is not null
            and o.uid <> v_member
            and t.source_user_id = v_member
        ) else 0 end
      )
      from mine m
    ),
    'group_totals', (
      select jsonb_build_object(
        'messages', count(*),
        'members', count(distinct m.uid),
        'words', coalesce(sum(m.word_count), 0)
      )
      from msgs m
    ),
    'rank', (
      select jsonb_build_object('messages', r.message_rank, 'likes', r.like_rank, 'of', (select count(*) from per_member))
      from ranked r
      where r.uid = v_member
    ),
    'previous_totals', case when v_prev_from is null then null else (
      select case when coalesce(sum(d.message_count), 0) = 0 then null else jsonb_build_object(
        'messages', sum(d.message_count),
        'likes', sum(d.favorite_count)
      ) end
      from public.daily_member_metrics d
      where d.group_id = p_group_id
        and d.import_id = v_import
        and d.source_user_id = v_member
        and d.local_date between v_prev_from and v_prev_to
    ) end,
    'by_month', coalesce((
      select jsonb_agg(jsonb_build_object('month', to_char(x.month, 'YYYY-MM-DD'), 'messages', x.messages) order by x.month)
      from (
        select date_trunc('month', m.local_date::timestamp)::date as month, count(*)::bigint as messages
        from mine m
        group by 1
      ) x
    ), '[]'::jsonb),
    'by_weekday', (
      select jsonb_agg(coalesce(c.messages, 0) order by s.dow)
      from generate_series(1, 7) s(dow)
      left join (
        select extract(isodow from m.local_date)::integer as dow, count(*)::bigint as messages
        from mine m group by 1
      ) c on c.dow = s.dow
    ),
    'by_hour', (
      select jsonb_agg(coalesce(c.messages, 0) order by s.hour)
      from generate_series(0, 23) s(hour)
      left join (
        select extract(hour from m.local_ts)::integer as hour, count(*)::bigint as messages
        from mine m group by 1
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
        'member_id', v_member, 'display_name', v_name,
        'date', to_char(x.local_date, 'YYYY-MM-DD'),
        'likes', x.favorite_count,
        'words', x.word_count,
        'attachment_types', to_jsonb(x.attachment_types)
      ) order by x.favorite_count desc, x.local_ts)
      from (
        select m.*
        from mine m
        where m.favorite_count > 0
        order by m.favorite_count desc, m.local_ts
        limit 3
      ) x
    ), '[]'::jsonb),
    'top_reactions', coalesce((
      select jsonb_agg(jsonb_build_object('key', x.key, 'count', x.total) order by x.total desc, x.key)
      from (select * from reaction_totals order by total desc, key limit 5) x
    ), '[]'::jsonb),
    'biggest_fan', (
      select jsonb_build_object('member_id', f.liker, 'display_name', mb.name, 'count', f.likes)
      from fans f join members mb on mb.id = f.liker
      order by f.likes desc, mb.name
      limit 1
    ),
    'favorite_member', (
      select jsonb_build_object('member_id', l.author, 'display_name', mb.name, 'count', l.likes)
      from liked l join members mb on mb.id = l.author
      order by l.likes desc, mb.name
      limit 1
    ),
    'reply_partner', (
      select jsonb_build_object('member_id', r.target, 'display_name', mb.name, 'count', r.total)
      from replied_to r join members mb on mb.id = r.target
      order by r.total desc, mb.name
      limit 1
    )
  )
  into v_result;

  return v_result;
end;
$$;

revoke all on function public.get_member_recap(uuid, text, timestamptz, timestamptz, boolean) from public, anon;
grant execute on function public.get_member_recap(uuid, text, timestamptz, timestamptz, boolean) to authenticated;
