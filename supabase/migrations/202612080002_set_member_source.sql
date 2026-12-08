-- Link (or unlink) a dashboard account to a GroupMe identity after the fact.
--
-- Until now the only way to set memberships.source_member_id was claiming an
-- invite, so the owner created by /setup could never be linked. Owners and
-- admins can now set the identity for any active membership in their group,
-- including their own. Pass null to unlink.

create or replace function public.set_member_source(p_membership_id uuid, p_source_member_id text)
returns void
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  target public.memberships%rowtype;
begin
  select * into target from public.memberships where id = p_membership_id and status = 'active' for update;
  if target.id is null then
    raise exception 'Membership not found.' using errcode = 'P0002';
  end if;
  if not private.has_group_role(target.group_id, array['owner', 'admin']::public.member_role[]) then
    raise exception 'Only the owner or an admin can link GroupMe identities.' using errcode = '42501';
  end if;
  if p_source_member_id is not null then
    if not exists (select 1 from public.source_members s where s.group_id = target.group_id and s.source_user_id = p_source_member_id) then
      raise exception 'That GroupMe member is not in this group.' using errcode = '23503';
    end if;
    if exists (
      select 1 from public.memberships m
      where m.group_id = target.group_id and m.source_member_id = p_source_member_id and m.id <> target.id
    ) then
      raise exception 'That GroupMe member is already linked to another account.' using errcode = '23505';
    end if;
  end if;
  update public.memberships set source_member_id = p_source_member_id, updated_at = now() where id = target.id;
end;
$$;

revoke all on function public.set_member_source(uuid, text) from public, anon;
grant execute on function public.set_member_source(uuid, text) to authenticated;
