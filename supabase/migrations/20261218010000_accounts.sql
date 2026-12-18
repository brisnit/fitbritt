-- Gym Ratz phase 1: accounts, encrypted backup and sync, profile photos.

-- ── Backups carry a revision, so two devices can never silently overwrite each other ──
alter table public.private_backups add column rev bigint not null default 1 check (rev >= 1);

drop policy "own backup only" on public.private_backups;
create policy "read own backup" on public.private_backups for select to authenticated using (user_id = (select auth.uid()));
create policy "delete own backup" on public.private_backups for delete to authenticated using (user_id = (select auth.uid()));
-- Writing goes only through save_backup, which checks the revision.

-- Saves only if the backup is still at `expected` (0 means "there isn't one yet"). Returns the new revision.
-- If another device saved first, it raises 'backup changed' and the caller merges and tries again.
create function public.save_backup(expected bigint, salt text, iv text, wrapped_key text, key_iv text, ciphertext text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  next_rev bigint;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  if expected = 0 then
    insert into public.private_backups (user_id, salt, iv, wrapped_key, key_iv, ciphertext, rev, updated_at)
    values (me, save_backup.salt, save_backup.iv, save_backup.wrapped_key, save_backup.key_iv, save_backup.ciphertext, 1, now())
    on conflict (user_id) do nothing
    returning rev into next_rev;
  else
    update public.private_backups b
    set salt = save_backup.salt, iv = save_backup.iv, wrapped_key = save_backup.wrapped_key, key_iv = save_backup.key_iv,
        ciphertext = save_backup.ciphertext, rev = b.rev + 1, updated_at = now()
    where b.user_id = me and b.rev = expected
    returning b.rev into next_rev;
  end if;
  if next_rev is null then raise exception 'backup changed' using errcode = '40001'; end if;
  return next_rev;
end;
$$;
revoke all on function public.save_backup from public, anon;
grant execute on function public.save_backup to authenticated;

-- ── Profile photos: private bucket, one folder per person ──
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 524288, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "add own photo" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "replace own photo" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "remove own photo" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "see own or partner photo" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or (storage.foldername(name))[1] in (select p::text from public.partner_ids() p)
  ));

-- A profile can only point at a photo in its own folder.
alter table public.profiles add constraint photo_in_own_folder check (photo_path is null or photo_path like id::text || '/%');

-- The export now includes the backup revision.
create or replace function public.export_my_data() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'exportedAt', now(),
    'account', (select jsonb_build_object('id', u.id, 'email', u.email, 'createdAt', u.created_at) from auth.users u where u.id = (select auth.uid())),
    'profile', (select to_jsonb(p) from public.profiles p where p.id = (select auth.uid())),
    'encryptedBackup', (select jsonb_build_object('revision', b.rev, 'updatedAt', b.updated_at, 'characters', char_length(b.ciphertext),
      'note', 'Encrypted on your device. Only your passphrase can open it.') from public.private_backups b where b.user_id = (select auth.uid())),
    'partnerships', coalesce((select jsonb_agg(to_jsonb(x)) from public.partnerships x where (select auth.uid()) in (x.user_a, x.user_b)), '[]'),
    'mySharing', coalesce((select jsonb_agg(to_jsonb(s)) from public.sharing s where s.user_id = (select auth.uid())), '[]'),
    'myPlans', coalesce((select jsonb_agg(to_jsonb(w)) from public.shared_workouts w where w.proposed_by = (select auth.uid())), '[]'),
    'myEntries', coalesce((select jsonb_agg(to_jsonb(e)) from public.live_events e where e.user_id = (select auth.uid())), '[]'),
    'myInvitations', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'status', i.status, 'createdAt', i.created_at)) from public.invitations i where i.inviter_id = (select auth.uid())), '[]')
  );
$$;
