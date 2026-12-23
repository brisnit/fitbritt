-- Accounts: encrypted backup revisions and private profile photos. Fictional people only.
begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

insert into auth.users (id, email) values
  ('00000000-0000-4000-a000-00000000000a', 'ava.dbtest@example.test'),
  ('00000000-0000-4000-a000-00000000000b', 'ben.dbtest@example.test'),
  ('00000000-0000-4000-a000-00000000000c', 'cal.dbtest@example.test');

create function pg_temp.act(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub',
    case who when 'ava' then '00000000-0000-4000-a000-00000000000a' when 'ben' then '00000000-0000-4000-a000-00000000000b'
      else '00000000-0000-4000-a000-00000000000c' end)::text, true);
  select set_config('role', 'authenticated', true);
$$;

-- ── Backups ──
select pg_temp.act('ava');
select is(public.save_backup(0, 'c2FsdHNhbHRzYWx0c2FsdA', 'aXZpdml2aXZpdml2', 'd3JhcHBlZA', 'aXZpdml2aXZpdml2', 'b25l'), 1::bigint, 'First backup is revision 1');
select throws_like($$select public.save_backup(0, 'c2FsdHNhbHRzYWx0c2FsdA', 'aXZpdml2aXZpdml2', 'd3JhcHBlZA', 'aXZpdml2aXZpdml2', 'dHdv')$$,
  '%backup changed%', 'A second "first" backup cannot replace the existing one');
select is(public.save_backup(1, 'c2FsdHNhbHRzYWx0c2FsdA', 'aXZpdml2aXZpdml2', 'd3JhcHBlZA', 'aXZpdml2aXZpdml2', 'dHdv'), 2::bigint, 'Saving on top of revision 1 makes 2');
select throws_like($$select public.save_backup(1, 'c2FsdHNhbHRzYWx0c2FsdA', 'aXZpdml2aXZpdml2', 'd3JhcHBlZA', 'aXZpdml2aXZpdml2', 'c3RhbGU')$$,
  '%backup changed%', 'A device that is behind cannot overwrite newer data');
select throws_like($$insert into public.private_backups (user_id, salt, iv, wrapped_key, key_iv, ciphertext) values (auth.uid(), 'c2FsdHNhbHRzYWx0c2FsdA', 'aXZpdml2aXZpdml2', 'd3JhcHBlZA', 'aXZpdml2aXZpdml2', 'eA')$$,
  '%', 'Writing a backup directly, without the revision check, is refused');
select throws_like($$update public.private_backups set rev = 99$$, '%permission denied%', 'Editing a backup directly is refused');
select is((select rev from public.private_backups), 2::bigint, 'The revision cannot be changed by hand');
reset role;

select pg_temp.act('ben');
select is((select count(*) from public.private_backups), 0::bigint, 'Ben cannot see Ava''s backup');
delete from public.private_backups;
select is(public.save_backup(0, 'c2FsdHNhbHRzYWx0c2FsdA', 'aXZpdml2aXZpdml2', 'd3JhcHBlZA', 'aXZpdml2aXZpdml2', 'YmVu'), 1::bigint, 'Ben''s backup is his own, separate one');
reset role;
select is((select ciphertext from public.private_backups where user_id = '00000000-0000-4000-a000-00000000000a'), 'dHdv', 'Ava''s backup is untouched by Ben');

set local role anon;
select throws_like($$select public.save_backup(0, 'a', 'b', 'c', 'd', 'e')$$, '%permission denied%', 'Signed out: cannot save a backup');
reset role;

-- ── Profile photos ──
select pg_temp.act('ava');
select lives_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('avatars', '00000000-0000-4000-a000-00000000000a/avatar.jpg', auth.uid()::text)$$, 'Ava adds her photo to her own folder');
select throws_like($$insert into storage.objects (bucket_id, name, owner_id) values ('avatars', '00000000-0000-4000-a000-00000000000b/avatar.jpg', auth.uid()::text)$$,
  '%row-level security%', 'Ava cannot put a photo in Ben''s folder');
insert into public.profiles (id, display_name, photo_path) values (auth.uid(), 'Ava', '00000000-0000-4000-a000-00000000000a/avatar.jpg');
select throws_like($$update public.profiles set photo_path = '00000000-0000-4000-a000-00000000000b/avatar.jpg' where id = auth.uid()$$,
  '%photo_in_own_folder%', 'A profile cannot point at someone else''s photo');
reset role;

select pg_temp.act('cal');
select is((select count(*) from storage.objects where bucket_id = 'avatars'), 0::bigint, 'A stranger cannot see Ava''s photo');
reset role;

create temp table kept (name text primary key, value text);
grant all on kept to authenticated;
select pg_temp.act('ava');
insert into kept select 'token', public.create_invitation();
reset role;
select pg_temp.act('ben');
insert into kept select 'pid', public.accept_invitation((select value from kept where name = 'token'))::text;
select is((select count(*) from storage.objects where bucket_id = 'avatars'), 1::bigint, 'A partner can see Ava''s photo');
select public.end_partnership((select value::uuid from kept where name = 'pid'));
select is((select count(*) from storage.objects where bucket_id = 'avatars'), 0::bigint, 'Once it ends, the photo is hidden again');
reset role;

select pg_temp.act('ava');
select is((public.export_my_data() -> 'encryptedBackup' ->> 'revision')::int, 2, 'Export shows the backup revision, not its contents');
reset role;

select * from finish();
rollback;
