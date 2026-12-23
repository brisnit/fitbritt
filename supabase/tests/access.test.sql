-- Table access: exactly what signed-in people and signed-out visitors may do, table by table.
-- Row Level Security then limits which rows; these checks pin down which actions and columns.
begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

-- Table-level privileges a role holds on a table, as "DELETE,SELECT".
create function pg_temp.table_privs(r text, t text) returns text language sql as $$
  select coalesce(string_agg(p, ',' order by p), '')
  from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER', 'MAINTAIN']) p
  where exists (select 1 from pg_class c, aclexplode(c.relacl) a
                where c.oid = ('public.' || t)::regclass and a.grantee = (select oid from pg_roles where rolname = r) and a.privilege_type = p);
$$;

-- Column-level privileges a role holds on a table, as "INSERT:id,UPDATE:status".
create function pg_temp.column_privs(r text, t text) returns text language sql as $$
  select coalesce(string_agg(a.privilege_type || ':' || att.attname, ',' order by a.privilege_type, att.attname), '')
  from pg_attribute att, aclexplode(att.attacl) a
  where att.attrelid = ('public.' || t)::regclass and att.attnum > 0 and not att.attisdropped
    and a.grantee = (select oid from pg_roles where rolname = r);
$$;

-- ── Signed-out visitors: nothing on any table ──
select is(
  (select string_agg(t, ',') from unnest(array['profiles', 'private_backups', 'blocks', 'invitations', 'partnerships', 'sharing',
     'shared_workouts', 'nudges', 'live_sessions', 'live_events', 'reactions']) t
   where pg_temp.table_privs('anon', t) <> '' or pg_temp.column_privs('anon', t) <> ''),
  null, 'Signed-out visitors have no access to any table');

-- ── Nobody can wipe a table or attach triggers, which would skip Row Level Security ──
select is(
  (select string_agg(t || ':' || r, ',') from unnest(array['profiles', 'private_backups', 'blocks', 'invitations', 'partnerships', 'sharing',
     'shared_workouts', 'nudges', 'live_sessions', 'live_events', 'reactions']) t, unnest(array['anon', 'authenticated']) r
   where pg_temp.table_privs(r, t) ~ 'TRUNCATE|TRIGGER|REFERENCES|MAINTAIN'),
  null, 'No TRUNCATE, TRIGGER, REFERENCES or MAINTAIN for visitors or signed-in people');

-- ── Signed-in people: only what the app needs ──
select is(pg_temp.table_privs('authenticated', 'profiles'), 'SELECT', 'Profiles: read');
select is(pg_temp.column_privs('authenticated', 'profiles'), 'INSERT:display_name,INSERT:id,INSERT:photo_path,UPDATE:display_name,UPDATE:id,UPDATE:photo_path',
  'Profiles: add and change only the name and photo');
select is(pg_temp.table_privs('authenticated', 'private_backups'), 'DELETE,SELECT', 'Backups: read and remove only');
select is(pg_temp.column_privs('authenticated', 'private_backups'), '', 'Backups: no direct writing (save_backup only)');
select is(pg_temp.table_privs('authenticated', 'blocks'), 'DELETE,SELECT', 'Blocks: see and unblock');
select is(pg_temp.column_privs('authenticated', 'blocks'), '', 'Blocks: blocking goes through block_person');
select is(pg_temp.table_privs('authenticated', 'invitations'), 'SELECT', 'Invitations: read only');
select is(pg_temp.column_privs('authenticated', 'invitations'), '', 'Invitations: change only through their functions');
select is(pg_temp.table_privs('authenticated', 'partnerships'), 'SELECT', 'Partnerships: read only');
select is(pg_temp.column_privs('authenticated', 'partnerships'), '', 'Partnerships: change only through their functions');
select is(pg_temp.table_privs('authenticated', 'sharing'), 'SELECT', 'Sharing: read');
select is(pg_temp.column_privs('authenticated', 'sharing'),
  'UPDATE:share_completions,UPDATE:share_presence,UPDATE:share_reps,UPDATE:share_schedule,UPDATE:share_weights,UPDATE:updated_at',
  'Sharing: change only the sharing switches');
select is(pg_temp.table_privs('authenticated', 'shared_workouts'), 'SELECT', 'Plans: read');
select is(pg_temp.column_privs('authenticated', 'shared_workouts'),
  'INSERT:gym,INSERT:partnership_id,INSERT:proposed_by,INSERT:repeats,INSERT:replaces,INSERT:starts_at,INSERT:time_zone,INSERT:workout,UPDATE:status',
  'Plans: propose, then only answer or cancel');
select is(pg_temp.table_privs('authenticated', 'nudges'), 'SELECT', 'Nudges: read');
select is(pg_temp.column_privs('authenticated', 'nudges'), 'INSERT:kind,INSERT:partnership_id,INSERT:sender_id', 'Nudges: send, never edit');
select is(pg_temp.table_privs('authenticated', 'live_sessions'), 'SELECT', 'Sessions: read');
select is(pg_temp.column_privs('authenticated', 'live_sessions'), 'INSERT:mode,INSERT:partnership_id,INSERT:started_by,UPDATE:status',
  'Sessions: start, then only end');
select is(pg_temp.table_privs('authenticated', 'live_events'), 'SELECT', 'Live entries: read');
select is(pg_temp.column_privs('authenticated', 'live_events'),
  'INSERT:exercise,INSERT:id,INSERT:kind,INSERT:load,INSERT:movement,INSERT:reps,INSERT:seq,INSERT:session_id,INSERT:set_index,INSERT:unit,INSERT:user_id',
  'Live entries: add only, never change or remove');
select is(pg_temp.table_privs('authenticated', 'reactions'), 'DELETE,SELECT', 'Reactions: read and take back');
select is(pg_temp.column_privs('authenticated', 'reactions'), 'INSERT:emoji,INSERT:partnership_id,INSERT:target,INSERT:user_id', 'Reactions: add');

-- ── Every table still has Row Level Security on ──
select is(
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity),
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r'),
  'Row Level Security is on for every public table');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r'),
  11::bigint, 'There are exactly the 11 Gym Ratz tables');

-- ── A table made later starts closed ──
create table public.later_test (id int);
select is(pg_temp.table_privs('anon', 'later_test') || pg_temp.table_privs('authenticated', 'later_test'), '', 'A new table gives visitors and signed-in people nothing');
drop table public.later_test;

-- ── The limits hold in practice ──
insert into auth.users (id, email) values ('00000000-0000-4000-a000-00000000000a', 'ava.dbtest@example.test');
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-a000-00000000000a"}', true);
set local role authenticated;
select throws_like($$truncate public.profiles$$, '%permission denied%', 'A signed-in person cannot wipe a table');
select throws_like($$update public.profiles set created_at = now() - interval '1 year' where id = auth.uid()$$, '%permission denied%',
  'Columns outside the list cannot be changed');
reset role;
set local role anon;
select throws_like($$select count(*) from public.private_backups$$, '%permission denied%', 'A visitor cannot read backups at all');
reset role;

select * from finish();
rollback;
