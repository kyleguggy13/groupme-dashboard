-- One round trip per dashboard page.
--
-- Before this, every page awaited get_available_years on its own (to resolve the
-- default "latest year" window) and then ran up to four more RPCs. get_dashboard
-- resolves the window in SQL and returns everything a page needs as one JSON
-- document. It delegates to the existing RPCs, so no query logic is duplicated
-- and each of them still performs its own membership check.

create or replace function public.get_dashboard(
  p_group_id uuid,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_latest_year boolean default false,
  p_include_summary boolean default true,
  p_include_trend boolean default true,
  p_include_history boolean default true,
  p_member_ids text[] default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, private, pg_temp
as $$
declare
  v_years integer[];
  v_year integer;
  v_from timestamptz := p_from;
  v_to timestamptz := p_to;
begin
  if not (select private.is_group_member(p_group_id)) then
    raise exception 'Not a member of this group.' using errcode = '42501';
  end if;

  select coalesce(array_agg(y.year order by y.year desc), '{}'::integer[])
    into v_years
  from public.get_available_years(p_group_id) y;

  if p_latest_year then
    v_year := coalesce(v_years[1], extract(year from now())::integer);
    -- Same text-to-timestamptz casts the client used to send for a year window.
    v_from := (v_year || '-01-01')::timestamptz;
    v_to := (v_year || '-12-31T23:59:59.999')::timestamptz;
  end if;

  return jsonb_build_object(
    'years', to_jsonb(v_years),
    'resolved_year', v_year,
    'summary', case when p_include_summary then (
      select to_jsonb(s) from public.get_recap_summary(p_group_id, v_from, v_to) s limit 1
    ) end,
    'rankings', coalesce((
      select jsonb_agg(to_jsonb(r) - 'ordinality' order by r.ordinality)
      from public.get_rankings(p_group_id, v_from, v_to) with ordinality r
    ), '[]'::jsonb),
    'trend', case when p_include_trend then coalesce((
      select jsonb_agg(to_jsonb(t) - 'ordinality' order by t.ordinality)
      from public.get_timeline(p_group_id, v_from, v_to, 'month', p_member_ids) with ordinality t
    ), '[]'::jsonb) end,
    'history', case when p_include_history then coalesce((
      select jsonb_agg(to_jsonb(h) - 'ordinality' order by h.ordinality)
      from public.get_group_history(p_group_id, v_from, v_to) with ordinality h
    ), '[]'::jsonb) end
  );
end;
$$;

revoke all on function public.get_dashboard(uuid, timestamptz, timestamptz, boolean, boolean, boolean, boolean, text[]) from public;
grant execute on function public.get_dashboard(uuid, timestamptz, timestamptz, boolean, boolean, boolean, boolean, text[]) to authenticated;
