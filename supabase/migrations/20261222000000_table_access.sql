-- Gym Ratz: explicit table access.
--
-- New hosted projects no longer give the API roles read or write access to new tables, so every
-- table's access is spelled out here instead of coming from defaults. Two layers apply to every request:
--   1. These grants: which actions, and which columns, a signed-in person may use at all.
--   2. Row Level Security (unchanged): which rows. People see their own rows, and their partners'
--      rows only where a partnership is active and that partner chose to share.
-- Signed-out visitors (anon) get nothing on any table. Writing a backup, accepting an invitation,
-- blocking someone and the like still go only through the checked functions in the earlier migrations.

-- Start from nothing, here and locally alike. This also removes TRUNCATE, which would skip Row Level Security.
revoke all on table
  public.profiles, public.private_backups, public.blocks, public.invitations, public.partnerships, public.sharing,
  public.shared_workouts, public.nudges, public.live_sessions, public.live_events, public.reactions
from public, anon, authenticated;

-- Tables made later start with no access too, so each one has to grant what it needs.
alter default privileges for role postgres in schema public revoke all on tables from public, anon, authenticated;

-- Your profile: your name and photo. Partners can read them; nobody else can (Row Level Security).
-- Removing it happens only through delete_my_account. The id is in the update list because
-- an upsert sets it, and Row Level Security only allows it to be your own.
grant select on public.profiles to authenticated;
grant insert (id, display_name, photo_path) on public.profiles to authenticated;
grant update (id, display_name, photo_path) on public.profiles to authenticated;

-- Your encrypted backup: read it or remove it. Saving goes only through save_backup.
grant select, delete on public.private_backups to authenticated;

-- People you've blocked: see the list and unblock. Blocking goes through block_person, which also ends the partnership.
grant select, delete on public.blocks to authenticated;

-- Invitations and partnerships change only through their functions.
grant select on public.invitations, public.partnerships to authenticated;

-- What you share with a partner: you change only your own choices (Row Level Security), and only these switches.
grant select on public.sharing to authenticated;
grant update (share_schedule, share_completions, share_presence, share_weights, share_reps, updated_at)
  on public.sharing to authenticated;

-- Planned workouts together: propose one, then answer or cancel it. Who answers is checked by its trigger.
grant select on public.shared_workouts to authenticated;
grant insert (partnership_id, proposed_by, starts_at, time_zone, gym, workout, repeats, replaces)
  on public.shared_workouts to authenticated;
grant update (status) on public.shared_workouts to authenticated;

-- Nudges are sent and seen, never edited.
grant select on public.nudges to authenticated;
grant insert (partnership_id, sender_id, kind) on public.nudges to authenticated;

-- Live sessions: start one, then end it.
grant select on public.live_sessions to authenticated;
grant insert (partnership_id, started_by, mode) on public.live_sessions to authenticated;
grant update (status) on public.live_sessions to authenticated;

-- Live session entries are permanent and belong to their author: add only, never change or remove.
grant select on public.live_events to authenticated;
grant insert (id, session_id, user_id, seq, kind, movement, exercise, set_index, load, unit, reps)
  on public.live_events to authenticated;

-- Reactions: add or take back your own.
grant select, delete on public.reactions to authenticated;
grant insert (partnership_id, user_id, target, emoji) on public.reactions to authenticated;
