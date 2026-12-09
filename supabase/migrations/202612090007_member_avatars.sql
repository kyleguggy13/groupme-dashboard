-- Each GroupMe member's profile photo, taken from the export by the browser importer
-- (the newest message's avatar_url, or conversation.json for current members).
-- Only GroupMe's image host is stored; the app shows initials when this is null.
-- Existing row-level security applies: group members read, owners and admins write.

alter table public.source_members
  add column if not exists avatar_url text;

alter table public.source_members
  drop constraint if exists source_members_avatar_url_check;

alter table public.source_members
  add constraint source_members_avatar_url_check
  check (avatar_url is null or (avatar_url like 'https://i.groupme.com/%' and length(avatar_url) <= 300));
