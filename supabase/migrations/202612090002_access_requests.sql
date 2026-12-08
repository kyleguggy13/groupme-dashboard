-- People ask for access with Google; the group owner approves them and picks their GroupMe member.
--
-- Anyone signed in with Google who has no membership can send one access request.
-- Nothing is granted until the owner approves it and chooses which GroupMe member
-- the person is. Approval creates the membership with that identity. Invite links
-- keep working as before.

create type public.access_request_status as enum ('pending', 'approved', 'rejected');

create table public.access_requests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null check (char_length(email) between 3 and 320 and email = lower(email)),
  display_name text not null check (char_length(display_name) between 1 and 120),
  avatar_url text check (avatar_url is null or char_length(avatar_url) <= 2048),
  status public.access_request_status not null default 'pending',
  source_member_id text,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references auth.users(id) on delete set null,
  foreign key (group_id, source_member_id) references public.source_members(group_id, source_user_id) on update cascade on delete set null (source_member_id),
  check ((status = 'pending') = (decided_at is null))
);

create unique index access_requests_one_pending on public.access_requests(group_id, user_id) where status = 'pending';
create index access_requests_group_status_idx on public.access_requests(group_id, status, created_at);
create index access_requests_user_idx on public.access_requests(user_id, created_at desc);

alter table public.access_requests enable row level security;

-- The requester sees their own requests; the owner sees every request for the group.
-- There are no write policies: changes go through the functions below.
create policy access_requests_read on public.access_requests for select to authenticated
  using (user_id = (select auth.uid()) or private.has_group_role(group_id, array['owner']::public.member_role[]));

create or replace function public.request_group_access()
returns uuid
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  target_group uuid;
  existing uuid;
  user_email text;
  user_name text;
  request_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in required.' using errcode = '42501';
  end if;
  -- DataBoard runs one private group; /api/setup refuses to create a second.
  select id into target_group from public.groups order by created_at limit 1;
  if target_group is null then
    raise exception 'This DataBoard has not been set up yet.' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.memberships m where m.group_id = target_group and m.user_id = auth.uid() and m.status = 'active') then
    raise exception 'You already have access.' using errcode = '23505';
  end if;
  if exists (select 1 from public.memberships m where m.group_id = target_group and m.user_id = auth.uid()) then
    raise exception 'Your access is paused. Ask the group owner.' using errcode = '42501';
  end if;
  select id into existing from public.access_requests where group_id = target_group and user_id = auth.uid() and status = 'pending';
  if existing is not null then
    return existing;
  end if;

  user_email := lower(coalesce(auth.jwt()->>'email', ''));
  if char_length(user_email) < 3 then
    raise exception 'Your Google account has no email address.' using errcode = '22023';
  end if;
  user_name := left(btrim(coalesce(nullif(auth.jwt()->'user_metadata'->>'full_name', ''), nullif(auth.jwt()->'user_metadata'->>'name', ''), split_part(user_email, '@', 1))), 120);
  insert into public.access_requests(group_id, user_id, email, display_name, avatar_url)
    values (target_group, auth.uid(), user_email, user_name, left(auth.jwt()->'user_metadata'->>'avatar_url', 2048))
    returning id into request_id;
  return request_id;
end;
$$;

create or replace function public.review_access_request(p_request_id uuid, p_approve boolean, p_source_member_id text default null)
returns void
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  target public.access_requests%rowtype;
begin
  if p_approve is null then
    raise exception 'Choose approve or reject.' using errcode = '22023';
  end if;
  select * into target from public.access_requests where id = p_request_id for update;
  if target.id is null then
    raise exception 'Access request not found.' using errcode = 'P0002';
  end if;
  if not private.has_group_role(target.group_id, array['owner']::public.member_role[]) then
    raise exception 'Only the group owner can approve access requests.' using errcode = '42501';
  end if;
  if target.status <> 'pending' then
    raise exception 'This request was already handled.' using errcode = '55000';
  end if;

  if p_approve then
    if p_source_member_id is null then
      raise exception 'Choose which GroupMe member this person is.' using errcode = '22023';
    end if;
    if not exists (select 1 from public.source_members s where s.group_id = target.group_id and s.source_user_id = p_source_member_id) then
      raise exception 'That GroupMe member is not in this group.' using errcode = '23503';
    end if;
    if exists (select 1 from public.memberships m where m.group_id = target.group_id and m.source_member_id = p_source_member_id) then
      raise exception 'That GroupMe member is already linked to another account.' using errcode = '23505';
    end if;
    if exists (select 1 from public.memberships m where m.group_id = target.group_id and m.user_id = target.user_id) then
      raise exception 'This person already has an account in the group.' using errcode = '23505';
    end if;
    insert into public.memberships(group_id, user_id, source_member_id, role, status)
      values (target.group_id, target.user_id, p_source_member_id, 'member', 'active');
    insert into public.profiles(id, display_name, avatar_url)
      values (target.user_id, target.display_name, target.avatar_url)
      on conflict (id) do update set display_name = excluded.display_name, avatar_url = excluded.avatar_url, updated_at = now();
  end if;

  update public.access_requests
    set status = case when p_approve then 'approved'::public.access_request_status else 'rejected'::public.access_request_status end,
        source_member_id = case when p_approve then p_source_member_id else null end,
        decided_at = now(),
        decided_by = auth.uid()
    where id = target.id;
end;
$$;

revoke all on table public.access_requests from anon;
revoke insert, update, delete on table public.access_requests from authenticated;
revoke all on function public.request_group_access() from public, anon;
revoke all on function public.review_access_request(uuid, boolean, text) from public, anon;
grant execute on function public.request_group_access() to authenticated;
grant execute on function public.review_access_request(uuid, boolean, text) to authenticated;
