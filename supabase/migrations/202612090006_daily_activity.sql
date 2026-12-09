-- Messages per local day, for the daily activity grid on Timeline and each
-- member's profile. Reads the same daily rollup as get_timeline, with the same
-- window, exclusion and member rules. Returns one JSON array of
-- [local_date, message_count] pairs, oldest first, so an all-time read isn't
-- cut off by the API's row limit.

create or replace function public.get_daily_activity(
  p_group_id uuid,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_member_ids text[] default null
)
returns jsonb
language sql
stable
security definer
set search_path = public, private, pg_temp
as $$
  select coalesce(jsonb_agg(jsonb_build_array(day.local_date, day.message_count) order by day.local_date), '[]'::jsonb)
  from (
    select d.local_date, sum(d.message_count)::bigint as message_count
    from public.groups g
    join public.daily_member_metrics d
      on d.group_id = g.id
     and d.import_id = g.active_import_id
    join public.source_members s
      on s.group_id = d.group_id
     and s.source_user_id = d.source_user_id
     and not s.is_excluded
    where g.id = p_group_id
      and (select private.is_group_member(p_group_id))
      and (p_from is null or d.local_date >= (p_from at time zone 'UTC')::date)
      and (p_to is null or d.local_date <= (p_to at time zone 'UTC')::date)
      and (p_member_ids is null or d.source_user_id = any(p_member_ids))
    group by d.local_date
  ) day;
$$;

revoke all on function public.get_daily_activity(uuid, timestamptz, timestamptz, text[]) from public, anon;
grant execute on function public.get_daily_activity(uuid, timestamptz, timestamptz, text[]) to authenticated;
