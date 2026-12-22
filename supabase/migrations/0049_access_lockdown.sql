-- 0049_access_lockdown.sql
--
-- Full security audit (2026-12-22). Backward compatible with the deployed app.
--
-- 1) Group chats: a group creator could add ANY user without consent and with
--    any role; a removed member could reset an old invite to 'pending' and
--    walk back in; messages had no size, format or rate limit; group photos
--    could point at an external server (IP tracking of every member).
-- 2) `profiles`: browser clients could write every column. Writes are now an
--    explicit allowlist, with length and format checks.
-- 3) Leftover Supabase default grants (TRUNCATE, TRIGGER, unused writes) are
--    removed, and new tables no longer get grants for browser roles.
-- 4) Size checks on the remaining tables written straight from the browser.
--
-- Idempotent.

-- ---------------------------------------------------------------------------
-- 1. Group chats
-- ---------------------------------------------------------------------------

drop policy if exists "group members insert by owner" on public.chat_group_members;
create policy "group members insert by owner" on public.chat_group_members
  for insert to authenticated
  with check (
    role = 'member'
    and public.is_group_owner(group_id)
    and exists (
      select 1 from public.friendships f
      where f.status = 'accepted'
        and (
          (f.requester_id = (select auth.uid()) and f.addressee_id = chat_group_members.user_id)
          or (f.addressee_id = (select auth.uid()) and f.requester_id = chat_group_members.user_id)
        )
    )
  );

drop policy if exists "chat_group_invites insert member" on public.chat_group_invites;
create policy "chat_group_invites insert member" on public.chat_group_invites
  for insert to authenticated
  with check (
    invited_by = (select auth.uid())
    and status = 'pending'
    and public.is_group_member(group_id)
    and exists (
      select 1 from public.friendships f
      where f.status = 'accepted'
        and (
          (f.requester_id = (select auth.uid()) and f.addressee_id = chat_group_invites.invited_user_id)
          or (f.addressee_id = (select auth.uid()) and f.requester_id = chat_group_invites.invited_user_id)
        )
    )
  );

-- An answered invite is final. It can no longer be flipped back to 'pending'.
drop policy if exists "chat_group_invites update invited" on public.chat_group_invites;
create policy "chat_group_invites update invited" on public.chat_group_invites
  for update to authenticated
  using (invited_user_id = (select auth.uid()) and status = 'pending')
  with check (invited_user_id = (select auth.uid()) and status in ('accepted', 'declined'));

-- Exact duplicates left by earlier migrations. The first one also skipped
-- the created_by check that "chat_groups update owner" has.
drop policy if exists "chat_groups owner update" on public.chat_groups;
drop policy if exists "groups delete by owner" on public.chat_groups;
drop policy if exists "chat_group_members delete self" on public.chat_group_members;
drop policy if exists "message_likes_delete_own" on public.message_likes;
drop policy if exists "message_likes_insert_own" on public.message_likes;
drop policy if exists "message_likes_select_participants" on public.message_likes;
drop policy if exists "posts owner delete" on public.posts;
drop policy if exists "posts owner update" on public.posts;
drop policy if exists "profiles select own" on public.profiles;

revoke insert, update on public.chat_groups from authenticated;
grant insert (name, created_by) on public.chat_groups to authenticated;
grant update (name, avatar_url) on public.chat_groups to authenticated;

alter table public.chat_groups drop constraint if exists chat_groups_avatar_url_check;
alter table public.chat_groups add constraint chat_groups_avatar_url_check
  check (avatar_url is null or avatar_url = ''
    or (avatar_url ~ '^data:image/(png|jpe?g|webp|gif);base64,' and length(avatar_url) <= 3000000));

alter table public.chat_group_messages drop constraint if exists chat_group_messages_size_check;
alter table public.chat_group_messages add constraint chat_group_messages_size_check
  check (length(coalesce(content, '')) <= 4000
    and (image_data is null
      or (image_data ~ '^data:image/(png|jpe?g|webp|gif);base64,' and length(image_data) <= 10000000)));

create index if not exists chat_group_messages_sender_created_idx
  on public.chat_group_messages (sender_id, created_at desc);

-- Group messages go straight to the database, so the limit lives here.
create or replace function public.limit_group_messages()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if auth.uid() is not null and (
    select count(*) from public.chat_group_messages m
    where m.sender_id = new.sender_id and m.created_at > now() - interval '1 minute'
  ) >= 30 then
    raise exception 'Too many messages.' using errcode = '54000';
  end if;
  return new;
end;
$$;
revoke all on function public.limit_group_messages() from public, anon, authenticated;

drop trigger if exists trg_limit_group_messages on public.chat_group_messages;
create trigger trg_limit_group_messages before insert on public.chat_group_messages
  for each row execute function public.limit_group_messages();

-- A banned account could still open groups, invite people and like messages.
do $$
declare t text;
begin
  foreach t in array array['chat_groups', 'chat_group_invites', 'chat_group_members', 'message_likes'] loop
    execute format('drop trigger if exists trg_block_banned on public.%I', t);
    execute format('create trigger trg_block_banned before insert on public.%I
      for each row execute function public.enforce_not_banned()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Profiles
-- ---------------------------------------------------------------------------

revoke all on public.profiles from anon;
do $$
declare cols text;
begin
  select string_agg(quote_ident(attname), ', ') into cols
  from pg_attribute
  where attrelid = 'public.profiles'::regclass and attnum > 0 and not attisdropped;
  execute format('revoke select (%s) on public.profiles from anon', cols);
end $$;

revoke insert, update on public.profiles from authenticated;
do $$
declare
  cols constant text := 'display_name, bio, avatar_url, banner_url, tagline, location, '
    'website_url, instagram_handle, artstation_handle, mediums, styles, influences, '
    'open_for_commissions, profile_accent, profile_banner_pattern, pinned_post_id, '
    'featured_skill_keys, drawing_media, drawing_subjects, drawing_style, '
    'drawing_style_notes, drawing_experience, drawing_goals, drawing_profile_completed_at, '
    'skills, streak_count, streak_last_date, ai_provider, gemini_model, groq_model, '
    'theme_id, custom_theme, mentor_status, activation_date, critique_default_open, '
    'preferred_medium';
begin
  -- `id` is part of the UPDATE list only because upserts name it; the policy
  -- keeps it equal to auth.uid().
  execute format('grant insert (id, %s), update (id, %s) on public.profiles to authenticated', cols, cols);
end $$;

alter table public.profiles drop constraint if exists profiles_text_limits_check;
alter table public.profiles add constraint profiles_text_limits_check check (
  length(coalesce(display_name, '')) <= 80
  and length(coalesce(bio, '')) <= 2000
  and length(coalesce(tagline, '')) <= 200
  and length(coalesce(location, '')) <= 120
  and length(coalesce(instagram_handle, '')) <= 100
  and length(coalesce(artstation_handle, '')) <= 100
  and length(coalesce(influences, '')) <= 1000
  and length(coalesce(profile_accent, '')) <= 40
  and length(coalesce(theme_id, '')) <= 40
  and length(coalesce(ai_provider, '')) <= 40
  and length(coalesce(gemini_model, '')) <= 100
  and length(coalesce(groq_model, '')) <= 100
  and length(coalesce(mentor_status, '')) <= 40
  and length(coalesce(activation_date, '')) <= 40
  and length(coalesce(streak_last_date, '')) <= 40
  and length(coalesce(custom_theme::text, '')) <= 4000
  and length(coalesce(skills::text, '')) <= 20000
  and length(coalesce(mediums::text, '')) <= 2000
  and length(coalesce(styles::text, '')) <= 2000
  and length(coalesce(featured_skill_keys::text, '')) <= 1000
);

alter table public.profiles drop constraint if exists profiles_urls_check;
alter table public.profiles add constraint profiles_urls_check check (
  (website_url is null or website_url = ''
    or (website_url ~* '^https?://' and length(website_url) <= 500))
  and (avatar_url is null or avatar_url = ''
    or (avatar_url ~ '^data:image/(png|jpe?g|webp|gif);base64,' and length(avatar_url) <= 3000000))
  and (banner_url is null or banner_url = ''
    or (banner_url ~ '^data:image/(png|jpe?g|webp|gif);base64,' and length(banner_url) <= 6000000))
);

-- ---------------------------------------------------------------------------
-- 3. Grants
-- ---------------------------------------------------------------------------

do $$
declare r record;
begin
  for r in
    select c.oid::regclass as rel
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'v', 'm', 'p')
  loop
    execute format('revoke truncate, references, trigger on %s from anon, authenticated', r.rel);
    execute format('revoke insert, update, delete on %s from anon', r.rel);
  end loop;
end $$;

revoke insert, update, delete on public.challenges, public.community_ratings,
  public.community_works, public.community_author_scores, public.community_medium_scores,
  public.community_work_scores, public.post_reactions from authenticated;
revoke update on public.challenge_progress, public.follows from authenticated;
revoke insert on public.notifications from authenticated;
-- Reports are created and resolved by the server only.
revoke insert, update, delete on public.reports from authenticated;

-- A new table starts closed. Each migration grants what the browser needs.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;
-- The built-in EXECUTE for PUBLIC can only be removed globally.
alter default privileges for role postgres revoke execute on functions from public;

-- ---------------------------------------------------------------------------
-- 4. Size checks on tables written straight from the browser
-- ---------------------------------------------------------------------------

alter table public.chat_messages drop constraint if exists chat_messages_size_check;
alter table public.chat_messages add constraint chat_messages_size_check
  check (length(content) <= 50000 and length(coalesce(images::text, '')) <= 20000000);

alter table public.reference_boards drop constraint if exists reference_boards_description_check;
alter table public.reference_boards add constraint reference_boards_description_check
  check (length(coalesce(description, '')) <= 2000);

alter table public.reference_items drop constraint if exists reference_items_limits_check;
alter table public.reference_items add constraint reference_items_limits_check check (
  image_url ~* '^(https?://|data:image/(png|jpe?g|webp|gif);base64,)'
  and length(image_url) <= 10000000
  and (source_url is null or source_url = ''
    or (source_url ~* '^https?://' and length(source_url) <= 2000))
  and length(coalesce(note, '')) <= 2000
);

alter table public.drawing_sessions drop constraint if exists drawing_sessions_duration_check;
alter table public.drawing_sessions add constraint drawing_sessions_duration_check
  check (duration_seconds between 0 and 604800);
