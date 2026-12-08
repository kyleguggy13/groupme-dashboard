-- Members link their own GroupMe account; the group owner approves each link.
--
-- A signed-in member signs in to GroupMe once. The server reads their GroupMe
-- user id with the GroupMe token, discards the token, and records a pending
-- request here. Nothing changes on the membership until the owner approves.
-- Only an approved request sets memberships.source_member_id.

create type public.link_request_status as enum ('pending', 'approved', 'rejected', 'replaced');

create table public.groupme_link_requests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  membership_id uuid not null references public.memberships(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  source_user_id text not null check (char_length(source_user_id) between 1 and 64),
  groupme_name text check (groupme_name is null or char_length(groupme_name) between 1 and 120),
  status public.link_request_status not null default 'pending',
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references auth.users(id) on delete set null,
  foreign key (group_id, source_user_id) references public.source_members(group_id, source_user_id) on update cascade on delete cascade,
  check ((status = 'pending') = (decided_at is null))
);

-- At most one open request per membership; a new request replaces the old one.
create unique index groupme_link_requests_one_pending on public.groupme_link_requests(membership_id) where status = 'pending';
create index groupme_link_requests_group_status_idx on public.groupme_link_requests(group_id, status, created_at desc);
create index groupme_link_requests_user_idx on public.groupme_link_requests(user_id, created_at desc);

alter table public.groupme_link_requests enable row level security;

-- The requester sees their own requests; the owner sees every request in the group.
-- There are no insert, update or delete policies: changes go through the functions below.
create policy groupme_link_requests_read on public.groupme_link_requests for select to authenticated
  using (user_id = (select auth.uid()) or private.has_group_role(group_id, array['owner']::public.member_role[]));

create or replace function public.request_groupme_link(p_group_id uuid, p_source_user_id text, p_groupme_name text default null)
returns uuid
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  mine public.memberships%rowtype;
  request_id uuid;
  clean_name text;
begin
  if auth.uid() is null then
    raise exception 'Sign in required.' using errcode = '42501';
  end if;
  select * into mine from public.memberships where group_id = p_group_id and user_id = auth.uid() and status = 'active' for update;
  if mine.id is null then
    raise exception 'You are not a member of this group.' using errcode = '42501';
  end if;
  if p_source_user_id is null or char_length(p_source_user_id) not between 1 and 64 then
    raise exception 'That GroupMe account could not be read.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.source_members s where s.group_id = p_group_id and s.source_user_id = p_source_user_id) then
    raise exception 'That GroupMe account is not in this group''s export.' using errcode = '23503';
  end if;
  if mine.source_member_id = p_source_user_id then
    raise exception 'Your account is already linked to that GroupMe account.' using errcode = '23505';
  end if;
  if exists (select 1 from public.memberships m where m.group_id = p_group_id and m.source_member_id = p_source_user_id and m.id <> mine.id) then
    raise exception 'That GroupMe account is already linked to another member.' using errcode = '23505';
  end if;

  clean_name := nullif(left(btrim(coalesce(p_groupme_name, '')), 120), '');
  update public.groupme_link_requests set status = 'replaced', decided_at = now() where membership_id = mine.id and status = 'pending';
  insert into public.groupme_link_requests(group_id, membership_id, user_id, source_user_id, groupme_name)
    values (p_group_id, mine.id, auth.uid(), p_source_user_id, clean_name)
    returning id into request_id;
  return request_id;
end;
$$;

create or replace function public.review_groupme_link(p_request_id uuid, p_approve boolean)
returns void
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  target public.groupme_link_requests%rowtype;
  linked public.memberships%rowtype;
begin
  if p_approve is null then
    raise exception 'Choose approve or reject.' using errcode = '22023';
  end if;
  select * into target from public.groupme_link_requests where id = p_request_id for update;
  if target.id is null then
    raise exception 'Link request not found.' using errcode = 'P0002';
  end if;
  if not private.has_group_role(target.group_id, array['owner']::public.member_role[]) then
    raise exception 'Only the group owner can approve GroupMe links.' using errcode = '42501';
  end if;
  if target.status <> 'pending' then
    raise exception 'This request was already handled.' using errcode = '55000';
  end if;

  if p_approve then
    select * into linked from public.memberships where id = target.membership_id and status = 'active' for update;
    if linked.id is null then
      raise exception 'That member no longer has access.' using errcode = 'P0002';
    end if;
    if exists (select 1 from public.memberships m where m.group_id = target.group_id and m.source_member_id = target.source_user_id and m.id <> linked.id) then
      raise exception 'That GroupMe account is already linked to another member.' using errcode = '23505';
    end if;
    update public.memberships set source_member_id = target.source_user_id, updated_at = now() where id = linked.id;
  end if;

  update public.groupme_link_requests
    set status = case when p_approve then 'approved'::public.link_request_status else 'rejected'::public.link_request_status end,
        decided_at = now(),
        decided_by = auth.uid()
    where id = target.id;
end;
$$;

revoke all on table public.groupme_link_requests from anon;
revoke insert, update, delete on table public.groupme_link_requests from authenticated;
revoke all on function public.request_groupme_link(uuid, text, text) from public, anon;
revoke all on function public.review_groupme_link(uuid, boolean) from public, anon;
grant execute on function public.request_groupme_link(uuid, text, text) to authenticated;
grant execute on function public.review_groupme_link(uuid, boolean) to authenticated;
