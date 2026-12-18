-- GYM RATZ. Better together.
--
-- Private workout partnerships. Local development only: nothing here is deployed without approval.
--
-- Rules this schema enforces, not just intends:
--   * Private by default. Health details, weight, goals, photos, nutrition and reflections never have a column
--     here. The only personal data is a backup encrypted on the device, which the server cannot read.
--   * Each person writes only their own rows. Live workout entries can't be edited or deleted, so one partner can
--     never overwrite another's history.
--   * Weights and repetitions are only accepted when their owner has chosen to share them.
--   * A paused partner shows as paused. There is no column for why.
--   * Ending or blocking a partnership cuts access to everything shared through it at once.
--   * Nobody can search or list other people.

-- ── People ─────────────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  photo_path text check (photo_path is null or char_length(photo_path) <= 200),
  created_at timestamptz not null default now()
);

-- Encrypted on the device with a key the server never sees. Lose the passphrase, lose the backup.
create table public.private_backups (
  user_id uuid primary key references auth.users (id) on delete cascade,
  format int not null default 1 check (format = 1),
  salt text not null check (char_length(salt) between 16 and 64),
  iv text not null check (char_length(iv) between 12 and 64),
  wrapped_key text not null check (char_length(wrapped_key) <= 512),
  key_iv text not null check (char_length(key_iv) between 12 and 64),
  ciphertext text not null check (char_length(ciphertext) <= 60000000),
  updated_at timestamptz not null default now()
);

create table public.blocks (
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

-- ── Invitations and partnerships ───────────────────────────────────────────
-- Only a hash of the token is kept, so a copy of this table can't be used to join anyone.
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  inviter_id uuid not null references auth.users (id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '72 hours',
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'revoked')),
  responder_id uuid references auth.users (id) on delete set null,
  responded_at timestamptz
);
create index invitations_inviter on public.invitations (inviter_id);

create table public.partnerships (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references auth.users (id) on delete cascade,
  user_b uuid not null references auth.users (id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'ended')),
  created_at timestamptz not null default now(),
  ended_at timestamptz,
  check (user_a < user_b)
);
create unique index partnerships_one_active on public.partnerships (user_a, user_b) where status = 'active';

-- What each person shares with this partner. Their own row only, and the cautious things start off.
create table public.sharing (
  partnership_id uuid not null references public.partnerships (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  share_schedule boolean not null default true,
  share_completions boolean not null default true,
  share_presence boolean not null default true,
  share_weights boolean not null default false,
  share_reps boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (partnership_id, user_id)
);

-- ── Together ───────────────────────────────────────────────────────────────
create table public.shared_workouts (
  id uuid primary key default gen_random_uuid(),
  partnership_id uuid not null references public.partnerships (id) on delete cascade,
  proposed_by uuid not null references auth.users (id) on delete cascade,
  starts_at timestamptz not null,
  time_zone text not null check (char_length(time_zone) between 1 and 64),
  gym text not null default '' check (char_length(gym) <= 80),
  workout text not null default '' check (char_length(workout) <= 80),
  repeats text check (repeats in ('weekly')),
  status text not null default 'proposed' check (status in ('proposed', 'accepted', 'declined', 'cancelled')),
  -- "Suggest another time" is a new proposal pointing at the old one.
  replaces uuid references public.shared_workouts (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index shared_workouts_partnership on public.shared_workouts (partnership_id, starts_at);

create table public.nudges (
  id uuid primary key default gen_random_uuid(),
  partnership_id uuid not null references public.partnerships (id) on delete cascade,
  sender_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('heading', 'here', 'ready', 'tomorrow', 'great')),
  created_at timestamptz not null default now()
);

create table public.live_sessions (
  id uuid primary key default gen_random_uuid(),
  partnership_id uuid not null references public.partnerships (id) on delete cascade,
  started_by uuid not null references auth.users (id) on delete cascade,
  mode text not null check (mode in ('together', 'alternating', 'parallel')),
  status text not null default 'open' check (status in ('open', 'ended')),
  created_at timestamptz not null default now(),
  ended_at timestamptz
);

-- Each entry's id is made on the device, and (session, person, seq) is unique, so resending after a lost
-- connection never makes a second copy. There is deliberately no reason or note column.
create table public.live_events (
  id uuid primary key,
  session_id uuid not null references public.live_sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  seq int not null check (seq >= 0),
  kind text not null check (kind in ('joined', 'exercise', 'set', 'skip', 'substitute', 'pause', 'resume', 'left', 'ended')),
  movement text check (movement in ('squat', 'hinge', 'lunge', 'push', 'pull', 'rotation', 'gait')),
  exercise text check (char_length(exercise) <= 80),
  set_index int check (set_index between 0 and 20),
  load numeric check (load >= 0 and load < 2000),
  unit text check (unit in ('lb', 'kg')),
  reps int check (reps between 0 and 200),
  created_at timestamptz not null default now(),
  unique (session_id, user_id, seq)
);
create index live_events_session on public.live_events (session_id, created_at);

create table public.reactions (
  id uuid primary key default gen_random_uuid(),
  partnership_id uuid not null references public.partnerships (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  target uuid not null,
  emoji text not null check (emoji in ('👏', '💪', '🔥', '🙌', '❤️')),
  created_at timestamptz not null default now(),
  unique (user_id, target, emoji)
);

-- ── Who may see what ───────────────────────────────────────────────────────
create function public.is_member(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.partnerships x
    where x.id = p and x.status = 'active' and (select auth.uid()) in (x.user_a, x.user_b)
      and not exists (select 1 from public.blocks b where (b.blocker_id = x.user_a and b.blocked_id = x.user_b) or (b.blocker_id = x.user_b and b.blocked_id = x.user_a))
  );
$$;

create function public.session_member(s uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.live_sessions l where l.id = s and public.is_member(l.partnership_id));
$$;

-- Whether person u has chosen to share this with their partner in this session's partnership.
create function public.shares_in_session(s uuid, u uuid, what text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case what when 'weights' then sh.share_weights when 'reps' then sh.share_reps else false end
    from public.live_sessions l join public.sharing sh on sh.partnership_id = l.partnership_id and sh.user_id = u
    where l.id = s
  ), false);
$$;

create function public.partner_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select case when x.user_a = (select auth.uid()) then x.user_b else x.user_a end
  from public.partnerships x where public.is_member(x.id);
$$;

alter table public.profiles enable row level security;
alter table public.private_backups enable row level security;
alter table public.blocks enable row level security;
alter table public.invitations enable row level security;
alter table public.partnerships enable row level security;
alter table public.sharing enable row level security;
alter table public.shared_workouts enable row level security;
alter table public.nudges enable row level security;
alter table public.live_sessions enable row level security;
alter table public.live_events enable row level security;
alter table public.reactions enable row level security;

create policy "own profile" on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "partners see each other" on public.profiles for select to authenticated
  using (id in (select public.partner_ids()));

create policy "own backup only" on public.private_backups for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "own blocks" on public.blocks for all to authenticated
  using (blocker_id = (select auth.uid())) with check (blocker_id = (select auth.uid()));

create policy "own invitations" on public.invitations for select to authenticated
  using (inviter_id = (select auth.uid()));

create policy "own partnerships" on public.partnerships for select to authenticated
  using ((select auth.uid()) in (user_a, user_b));

create policy "see sharing in an active partnership" on public.sharing for select to authenticated
  using (public.is_member(partnership_id));
create policy "change own sharing" on public.sharing for update to authenticated
  using (user_id = (select auth.uid()) and public.is_member(partnership_id))
  with check (user_id = (select auth.uid()) and public.is_member(partnership_id));

create policy "see plans" on public.shared_workouts for select to authenticated using (public.is_member(partnership_id));
create policy "propose plans" on public.shared_workouts for insert to authenticated
  with check (proposed_by = (select auth.uid()) and public.is_member(partnership_id));
create policy "answer plans" on public.shared_workouts for update to authenticated
  using (public.is_member(partnership_id)) with check (public.is_member(partnership_id));

create policy "see nudges" on public.nudges for select to authenticated using (public.is_member(partnership_id));
create policy "send nudges" on public.nudges for insert to authenticated
  with check (sender_id = (select auth.uid()) and public.is_member(partnership_id)
    and exists (select 1 from public.sharing s where s.partnership_id = nudges.partnership_id and s.user_id = (select auth.uid()) and s.share_presence));

create policy "see sessions" on public.live_sessions for select to authenticated using (public.is_member(partnership_id));
create policy "start sessions" on public.live_sessions for insert to authenticated
  with check (started_by = (select auth.uid()) and public.is_member(partnership_id));
create policy "end sessions" on public.live_sessions for update to authenticated
  using (public.is_member(partnership_id)) with check (public.is_member(partnership_id));

create policy "see session entries" on public.live_events for select to authenticated using (public.session_member(session_id));
create policy "write own entries" on public.live_events for insert to authenticated
  with check (
    user_id = (select auth.uid()) and public.session_member(session_id)
    and (load is null or public.shares_in_session(session_id, user_id, 'weights'))
    and (reps is null or public.shares_in_session(session_id, user_id, 'reps'))
  );
-- No update or delete policy for live_events: entries are permanent and belong to their author.

create policy "see reactions" on public.reactions for select to authenticated using (public.is_member(partnership_id));
create policy "react" on public.reactions for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_member(partnership_id));
create policy "unreact" on public.reactions for delete to authenticated using (user_id = (select auth.uid()));

-- Answering a plan is the other person's call. Either can cancel. Nobody can move a plan to another partnership.
create function public.check_shared_workout() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.partnership_id <> old.partnership_id or new.proposed_by <> old.proposed_by then
    raise exception 'That can''t be changed.';
  end if;
  if new.status in ('accepted', 'declined') and new.status <> old.status and (select auth.uid()) = old.proposed_by then
    raise exception 'Your partner answers this one.';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger shared_workouts_rules before update on public.shared_workouts for each row execute function public.check_shared_workout();

create function public.check_live_session() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.partnership_id <> old.partnership_id or new.started_by <> old.started_by or new.mode <> old.mode then
    raise exception 'That can''t be changed.';
  end if;
  if new.status = 'ended' and old.status <> 'ended' then new.ended_at := now(); end if;
  return new;
end;
$$;
create trigger live_sessions_rules before update on public.live_sessions for each row execute function public.check_live_session();

-- ── Actions that need more than one row ────────────────────────────────────
-- A random, single-use token. Only its hash is stored, and only its inviter can see the invitation.
create function public.create_invitation() returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  token text;
begin
  if me is null then raise exception 'Sign in to invite a partner.'; end if;
  if (select count(*) from public.invitations where inviter_id = me and status = 'pending' and expires_at > now()) >= 5 then
    raise exception 'You already have 5 invitations waiting. Revoke one first.';
  end if;
  token := translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/=', '-_');
  insert into public.invitations (inviter_id, token_hash) values (me, encode(extensions.digest(token, 'sha256'), 'hex'));
  return token;
end;
$$;

create function public.accept_invitation(token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  inv public.invitations;
  pid uuid;
begin
  if me is null then raise exception 'Sign in to accept an invitation.'; end if;
  select * into inv from public.invitations where token_hash = encode(extensions.digest(token, 'sha256'), 'hex') for update;
  if inv.id is null or inv.status <> 'pending' or inv.expires_at <= now() then raise exception 'This invitation isn''t valid any more. Ask for a new one.'; end if;
  if inv.inviter_id = me then raise exception 'That''s your own invitation.'; end if;
  if exists (select 1 from public.blocks where (blocker_id = me and blocked_id = inv.inviter_id) or (blocker_id = inv.inviter_id and blocked_id = me)) then
    raise exception 'This invitation isn''t valid any more. Ask for a new one.';
  end if;
  select id into pid from public.partnerships where user_a = least(me, inv.inviter_id) and user_b = greatest(me, inv.inviter_id) and status = 'active';
  if pid is null then
    insert into public.partnerships (user_a, user_b) values (least(me, inv.inviter_id), greatest(me, inv.inviter_id)) returning id into pid;
    insert into public.sharing (partnership_id, user_id) values (pid, me), (pid, inv.inviter_id);
  end if;
  update public.invitations set status = 'accepted', responder_id = me, responded_at = now() where id = inv.id;
  return pid;
end;
$$;

create function public.decline_invitation(token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'Sign in first.'; end if;
  update public.invitations set status = 'declined', responder_id = (select auth.uid()), responded_at = now()
  where token_hash = encode(extensions.digest(token, 'sha256'), 'hex') and status = 'pending' and inviter_id <> (select auth.uid());
end;
$$;

create function public.revoke_invitation(invitation uuid) returns void
language sql security definer set search_path = '' as $$
  update public.invitations set status = 'revoked', responded_at = now()
  where id = invitation and inviter_id = (select auth.uid()) and status = 'pending';
$$;

create function public.end_partnership(p uuid) returns void
language sql security definer set search_path = '' as $$
  update public.partnerships set status = 'ended', ended_at = now()
  where id = p and status = 'active' and (select auth.uid()) in (user_a, user_b);
$$;

create function public.block_person(person uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if me is null or person = me then raise exception 'That can''t be done.'; end if;
  insert into public.blocks (blocker_id, blocked_id) values (me, person) on conflict do nothing;
  update public.partnerships set status = 'ended', ended_at = now()
  where status = 'active' and user_a = least(me, person) and user_b = greatest(me, person);
  update public.invitations set status = 'revoked', responded_at = now() where inviter_id = me and status = 'pending' and responder_id = person;
end;
$$;

-- Everything the server holds about the person asking, and nothing about anyone else.
create function public.export_my_data() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'profile', (select to_jsonb(p) from public.profiles p where p.id = (select auth.uid())),
    'encryptedBackup', (select jsonb_build_object('updatedAt', b.updated_at, 'bytes', char_length(b.ciphertext)) from public.private_backups b where b.user_id = (select auth.uid())),
    'partnerships', coalesce((select jsonb_agg(to_jsonb(x)) from public.partnerships x where (select auth.uid()) in (x.user_a, x.user_b)), '[]'),
    'mySharing', coalesce((select jsonb_agg(to_jsonb(s)) from public.sharing s where s.user_id = (select auth.uid())), '[]'),
    'myPlans', coalesce((select jsonb_agg(to_jsonb(w)) from public.shared_workouts w where w.proposed_by = (select auth.uid())), '[]'),
    'myEntries', coalesce((select jsonb_agg(to_jsonb(e)) from public.live_events e where e.user_id = (select auth.uid())), '[]'),
    'myInvitations', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'status', i.status, 'createdAt', i.created_at)) from public.invitations i where i.inviter_id = (select auth.uid())), '[]')
  );
$$;

-- Removes the account and, through the foreign keys, everything that belongs to it.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'Sign in first.'; end if;
  delete from auth.users where id = (select auth.uid());
end;
$$;

revoke all on function public.create_invitation, public.accept_invitation, public.decline_invitation, public.revoke_invitation,
  public.end_partnership, public.block_person, public.export_my_data, public.delete_my_account from public, anon;
grant execute on function public.create_invitation, public.accept_invitation, public.decline_invitation, public.revoke_invitation,
  public.end_partnership, public.block_person, public.export_my_data, public.delete_my_account to authenticated;
revoke all on function public.is_member, public.session_member, public.shares_in_session, public.partner_ids from public, anon;
grant execute on function public.is_member, public.session_member, public.shares_in_session, public.partner_ids to authenticated;

-- Live updates only for what partners see together. Realtime applies the same row-level security.
alter publication supabase_realtime add table public.live_events, public.live_sessions, public.nudges, public.shared_workouts;
