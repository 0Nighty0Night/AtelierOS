-- 0031_social_rls_hardening.sql
--
-- Audyt RLS 2026-12-13, część 2. Polityki, które pozwalały klientowi
-- (anon key + własny JWT, np. z konsoli przeglądarki) obejść logikę API:
--
-- 1) chat_group_members "insert self" sprawdzała tylko `user_id = auth.uid()`.
--    Każdy mógł dopisać się do DOWOLNEJ prywatnej grupy — nawet z rolą
--    `owner` — i czytać jej wiadomości. Teraz:
--      • `owner` tylko we własnej grupie (created_by = ja; tworzenie grupy),
--      • `member` tylko z oczekującym zaproszeniem (akceptacja zaproszenia).
--
-- 2) chat_group_invites "update invited" pozwalała zaproszonemu zmienić
--    dowolną kolumnę, np. `group_id` na cudzą grupę, i dołączyć do niej
--    przez (1). Klient może zmieniać już tylko `status`.
--
-- 3) friendships: requester mógł sam ustawić `status = 'accepted'`
--    (UPDATE albo od razu INSERT), omijając zgodę drugiej strony — a
--    przyjaźń odblokowuje wiadomości prywatne. Zapis wyłącznie przez
--    /api/friends (service_role).
--
-- 4) messages: INSERT z klienta omijał rate-limit, ban-check API i warunek
--    „tylko do znajomych"; UPDATE pozwalał odbiorcy przepisać treść
--    otrzymanej wiadomości. Zapis wyłącznie przez /api/messages.

-- 1) Dołączanie do grupy -----------------------------------------------------
drop policy if exists "chat_group_members insert self" on public.chat_group_members;
create policy "chat_group_members insert self" on public.chat_group_members
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and (
      (
        role = 'owner'
        and exists (
          select 1 from public.chat_groups g
          where g.id = group_id and g.created_by = auth.uid()
        )
      )
      or (role = 'member' and public.is_group_invitee(group_id))
    )
  );

-- 2) Zaproszenia: tylko status ----------------------------------------------
revoke update on public.chat_group_invites from anon, authenticated;
grant update (status) on public.chat_group_invites to authenticated;

-- 3) Znajomości: zapis tylko przez API --------------------------------------
revoke insert, update on public.friendships from anon, authenticated;

-- 4) Wiadomości prywatne: zapis tylko przez API -----------------------------
revoke insert, update on public.messages from anon, authenticated;

select pg_notify('pgrst', 'reload schema');
