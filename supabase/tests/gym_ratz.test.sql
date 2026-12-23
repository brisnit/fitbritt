-- Gym Ratz security tests. Three fictional people, no real data:
--   Ava and Ben become partners. Cal is a stranger who keeps trying to get in.
begin;
create extension if not exists pgtap with schema extensions;
select plan(51);

insert into auth.users (id, email) values
  ('00000000-0000-4000-a000-00000000000a', 'ava.dbtest@example.test'),
  ('00000000-0000-4000-a000-00000000000b', 'ben.dbtest@example.test'),
  ('00000000-0000-4000-a000-00000000000c', 'cal.dbtest@example.test');

create temp table kept (name text primary key, value text);
grant all on kept to authenticated, anon;

create function pg_temp.act(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub',
    case who when 'ava' then '00000000-0000-4000-a000-00000000000a' when 'ben' then '00000000-0000-4000-a000-00000000000b'
      else '00000000-0000-4000-a000-00000000000c' end)::text, true);
  select set_config('role', 'authenticated', true);
$$;

-- ── Nothing private has a column ──
select hasnt_column('public', 'live_events', 'reason', 'A pause carries no reason');
select hasnt_column('public', 'live_events', 'note', 'Live entries carry no notes');
select hasnt_column('public', 'profiles', 'email', 'Profiles hold no email');

-- ── Signed out ──
set local role anon;
select throws_like($$select public.create_invitation()$$, '%permission denied%', 'Signed out: cannot invite');
select throws_like($$select public.accept_invitation('anything')$$, '%permission denied%', 'Signed out: cannot accept');
select throws_like($$select count(*) from public.profiles$$, '%permission denied%', 'Signed out: cannot read profiles at all');
reset role;

-- ── Profiles ──
select pg_temp.act('ava'); insert into public.profiles (id, display_name) values ('00000000-0000-4000-a000-00000000000a', 'Ava'); reset role;
select pg_temp.act('ben'); insert into public.profiles (id, display_name) values ('00000000-0000-4000-a000-00000000000b', 'Ben'); reset role;
select pg_temp.act('cal'); insert into public.profiles (id, display_name) values ('00000000-0000-4000-a000-00000000000c', 'Cal');
select throws_like($$insert into public.profiles (id, display_name) values ('00000000-0000-4000-a000-00000000000d', 'Fake')$$,
  '%', 'Cannot create a profile for someone else');
select is((select count(*) from public.profiles), 1::bigint, 'Before partnering, Cal sees only Cal (no search)');
reset role;

-- ── Private backup ──
select pg_temp.act('ava');
select public.save_backup(0, 'c2FsdHNhbHRzYWx0c2FsdA', 'aXZpdml2aXZpdml2', 'd3JhcHBlZA', 'aXZpdml2aXZpdml2', 'Y2lwaGVydGV4dA');
select is((select count(*) from public.private_backups), 1::bigint, 'Ava sees her own backup');
reset role;

-- ── Invitations ──
select pg_temp.act('ava');
insert into kept values ('first', public.create_invitation());
select is((select count(*) from public.invitations), 1::bigint, 'Ava sees her pending invitation');
select is((select status from public.invitations), 'pending', 'It starts pending');
select throws_like($$select public.accept_invitation((select value from kept where name = 'first'))$$, '%own invitation%', 'Cannot accept your own invitation');
reset role;
select isnt((select token_hash from public.invitations where inviter_id = '00000000-0000-4000-a000-00000000000a' limit 1), (select value from kept where name = 'first'), 'Only a hash of the token is stored');

select pg_temp.act('cal');
select is((select count(*) from public.invitations), 0::bigint, 'Cal cannot see invitations');
select throws_like($$select public.accept_invitation('made-up-token')$$, '%isn''t valid%', 'A guessed token fails');
reset role;

select pg_temp.act('ben');
insert into kept select 'pid', public.accept_invitation((select value from kept where name = 'first'))::text;
select is((select count(*) from public.partnerships), 1::bigint, 'Ben is now Ava''s partner');
select is((select display_name from public.profiles where id = '00000000-0000-4000-a000-00000000000a'), 'Ava', 'Partners see each other''s name');
select is((select count(*) from public.private_backups), 0::bigint, 'Ben cannot see Ava''s private backup');
select throws_like($$update public.private_backups set ciphertext = 'b3ZlcndyaXR0ZW4' where user_id = '00000000-0000-4000-a000-00000000000a'$$,
  '%permission denied%', 'Ben''s attempt to write to Ava''s backup is refused');
reset role;
select is((select ciphertext from public.private_backups where user_id = '00000000-0000-4000-a000-00000000000a'), 'Y2lwaGVydGV4dA', 'Ben cannot overwrite Ava''s backup');

select pg_temp.act('cal');
select throws_like($$select public.accept_invitation((select value from kept where name = 'first'))$$, '%isn''t valid%', 'An invitation works only once');
select is((select count(*) from public.profiles), 1::bigint, 'Cal still sees only himself');
select is((select count(*) from public.partnerships), 0::bigint, 'Cal cannot see their partnership');
select is((select count(*) from public.sharing), 0::bigint, 'Cal cannot see their sharing choices');
select throws_like($$insert into public.nudges (partnership_id, sender_id, kind) values ((select value::uuid from kept where name = 'pid'), auth.uid(), 'here')$$,
  '%row-level security%', 'Cal cannot message their partnership');
select throws_like($$insert into public.live_sessions (partnership_id, started_by, mode) values ((select value::uuid from kept where name = 'pid'), auth.uid(), 'together')$$,
  '%row-level security%', 'Cal cannot start a session in their partnership');
reset role;

-- ── Sharing consent ──
select is((select bool_or(share_weights or share_reps) from public.sharing where partnership_id = (select value::uuid from kept where name = 'pid')), false, 'Weights and reps start private for both');
select pg_temp.act('ava');
update public.sharing set share_weights = true where user_id = '00000000-0000-4000-a000-00000000000b';
reset role;
select is((select share_weights from public.sharing where user_id = '00000000-0000-4000-a000-00000000000b'), false, 'Ava cannot change Ben''s sharing');

-- ── Live session ──
select pg_temp.act('ava');
with s as (insert into public.live_sessions (partnership_id, started_by, mode)
  values ((select value::uuid from kept where name = 'pid'), auth.uid(), 'alternating') returning id) insert into kept select 'sid', id::text from s;
reset role;
select pg_temp.act('ben');
select throws_like($$insert into public.live_events (id, session_id, user_id, seq, kind, exercise, set_index, load, unit, reps)
  values (gen_random_uuid(), (select value::uuid from kept where name = 'sid'), auth.uid(), 1, 'set', 'Goblet squat', 0, 25, 'lb', 10)$$,
  '%row-level security%', 'Ben''s weight is refused until he chooses to share it');
select lives_ok($$insert into public.live_events (id, session_id, user_id, seq, kind, exercise, set_index)
  values ('00000000-0000-4000-b000-000000000001', (select value::uuid from kept where name = 'sid'), auth.uid(), 1, 'set', 'Goblet squat', 0)$$,
  'Ben logs a set without numbers');
select throws_like($$insert into public.live_events (id, session_id, user_id, seq, kind)
  values (gen_random_uuid(), (select value::uuid from kept where name = 'sid'), auth.uid(), 1, 'set')$$,
  '%duplicate key%', 'A resent entry after a dropped connection is not saved twice');
select throws_like($$insert into public.live_events (id, session_id, user_id, seq, kind)
  values (gen_random_uuid(), (select value::uuid from kept where name = 'sid'), '00000000-0000-4000-a000-00000000000a', 9, 'pause')$$,
  '%row-level security%', 'Ben cannot write an entry as Ava');
update public.sharing set share_weights = true, share_reps = true where user_id = auth.uid();
select lives_ok($$insert into public.live_events (id, session_id, user_id, seq, kind, exercise, set_index, load, unit, reps)
  values (gen_random_uuid(), (select value::uuid from kept where name = 'sid'), auth.uid(), 2, 'set', 'Goblet squat', 1, 25, 'lb', 10)$$,
  'After Ben opts in, his numbers are accepted');
reset role;

select pg_temp.act('ava');
select throws_like($$update public.live_events set exercise = 'Changed' where id = '00000000-0000-4000-b000-000000000001'$$,
  '%permission denied%', 'Changing a live entry is refused');
select throws_like($$delete from public.live_events where id = '00000000-0000-4000-b000-000000000001'$$,
  '%permission denied%', 'Deleting a live entry is refused');
select is((select count(*) from public.live_events), 2::bigint, 'Ava sees Ben''s entries in their session');
reset role;
select is((select exercise from public.live_events where id = '00000000-0000-4000-b000-000000000001'), 'Goblet squat', 'Ava cannot change or delete Ben''s history');

-- ── Plans ──
select pg_temp.act('ava');
with s as (insert into public.shared_workouts (partnership_id, proposed_by, starts_at, time_zone, gym, workout)
  values ((select value::uuid from kept where name = 'pid'), auth.uid(), now() + interval '2 days', 'America/New_York', 'Main Street gym', 'Strength A') returning id) insert into kept select 'plan', id::text from s;
select throws_like($$update public.shared_workouts set status = 'accepted' where id = (select value::uuid from kept where name = 'plan')$$,
  '%partner answers%', 'Ava cannot accept her own proposal');
reset role;
select pg_temp.act('ben');
select lives_ok($$update public.shared_workouts set status = 'accepted' where id = (select value::uuid from kept where name = 'plan')$$, 'Ben accepts it');
reset role;

-- ── Expired and revoked invitations ──
select pg_temp.act('ava');
insert into kept values ('old', public.create_invitation()), ('pulled', public.create_invitation());
reset role;
update public.invitations set expires_at = now() - interval '1 minute'
  where token_hash = encode(extensions.digest((select value from kept where name = 'old'), 'sha256'), 'hex');
select pg_temp.act('ava');
select public.revoke_invitation((select id from public.invitations where token_hash = encode(extensions.digest((select value from kept where name = 'pulled'), 'sha256'), 'hex')));
reset role;
select pg_temp.act('cal');
select throws_like($$select public.accept_invitation((select value from kept where name = 'old'))$$, '%isn''t valid%', 'An expired invitation fails');
select throws_like($$select public.accept_invitation((select value from kept where name = 'pulled'))$$, '%isn''t valid%', 'A revoked invitation fails');
reset role;

-- ── Export ──
select pg_temp.act('ava');
select is(jsonb_array_length(public.export_my_data() -> 'myEntries'), 0, 'Ava''s export has none of Ben''s entries');
reset role;

-- ── Ending a partnership cuts access at once ──
select pg_temp.act('ben');
select public.end_partnership((select value::uuid from kept where name = 'pid'));
reset role;
select pg_temp.act('ava');
select is((select count(*) from public.profiles), 1::bigint, 'After it ends, Ava no longer sees Ben');
select is((select count(*) from public.live_events), 0::bigint, 'After it ends, Ava no longer sees his entries');
select is((select count(*) from public.shared_workouts), 0::bigint, 'After it ends, the plans are hidden');
select throws_like($$insert into public.nudges (partnership_id, sender_id, kind) values ((select value::uuid from kept where name = 'pid'), auth.uid(), 'ready')$$,
  '%row-level security%', 'After it ends, no more nudges');
insert into kept values ('again', public.create_invitation());
reset role;

-- ── Blocking ──
select pg_temp.act('ben');
insert into kept select 'pid2', public.accept_invitation((select value from kept where name = 'again'))::text;
select is((select count(*) from public.profiles), 2::bigint, 'They partner again');
select public.block_person('00000000-0000-4000-a000-00000000000a');
select is((select count(*) from public.profiles), 1::bigint, 'Blocking ends it immediately');
reset role;
select pg_temp.act('ava');
insert into kept values ('blocked', public.create_invitation());
reset role;
select pg_temp.act('ben');
select throws_like($$select public.accept_invitation((select value from kept where name = 'blocked'))$$, '%isn''t valid%', 'A blocked pair cannot reconnect');
reset role;

-- ── Deleting an account ──
select pg_temp.act('cal');
select public.delete_my_account();
reset role;
select is((select count(*) from auth.users where id = '00000000-0000-4000-a000-00000000000c'), 0::bigint, 'Cal''s account is gone');
select is((select count(*) from public.profiles where id = '00000000-0000-4000-a000-00000000000c'), 0::bigint, 'And his profile with it');

select * from finish();
rollback;
