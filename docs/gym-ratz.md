# GYM RATZ. Better together.

A private workout partnership for two people. This is the plan, and a record of what exists so far.

**Status:** local development only. The database schema, its security rules and 48 automated attack tests run against a local Supabase stack in Docker. The partner rules are a pure module with tests. Nothing is deployed, and the production app has not changed. No accounts exist, and no real data has left any device.

**Needs your approval before going further:**

1. Creating a free Supabase project under your personal account.
2. Choosing an email sender for sign-in codes.
3. Any step that costs money.
4. Uploading any real data.
5. Shipping sign-in to production.

## 1. Current architecture (audit)

- **Offline first.** Everything lives on the device: SQLite on native, IndexedDB on the web PWA. Both stores share one schema, one set of migrations and the same rule checks, verified in tests.
- **No accounts.** There is no login, no user id and no server copy of personal data. Export and import of a JSON backup file is the only backup.
- **One server feature.** Web reminders call `/api/push` on Vercel. It stores only reminder times and random keys, never health data, behind a setup code kept in the Mac keychain.
- **Layers:**
  - domain: pure rules
  - data: stores and migrations
  - state: actions and selectors
  - services: platform-specific
  - components and routes (Expo Router)

  New features slot in at each layer without touching the others.

**What that means for Gym Ratz:** partnerships need a server, because two devices have to agree on invitations, plans and live sets. The safe shape is to keep the private, offline app exactly as it is and add a separate shared layer beside it. The shared layer carries only what each person explicitly chooses to share. Signing in stays optional: FitBritt keeps working fully without an account.

## 2. Recommended architecture

```
 FitBritt app (unchanged, offline)            Supabase (dedicated FitBritt project, personal account)
 ┌──────────────────────────────┐             ┌──────────────────────────────────────────────┐
 │ Local store: all health data │──encrypt──▶ │ private_backups: ciphertext only (optional)  │
 │ (weight, meds, notes, plans) │  on device  │                                              │
 │                              │             │ Auth: email code / magic link                │
 │ Gym Ratz screens  ───────────┼──anon key──▶│ Postgres + row-level security on every table │
 │ (opt-in, signed in)          │◀─realtime───│ Realtime: live sessions, plans, nudges       │
 └──────────────────────────────┘             └──────────────────────────────────────────────┘
```

- **Supabase** provides Auth, Postgres, Realtime and row-level security (RLS) in one service.
  - It has a free tier and open source tooling, so the whole stack runs locally in Docker for development and tests.
  - RLS means the database itself enforces who can read what. Realtime honours the same rules.
  - The Expo and web client uses `@supabase/supabase-js` with the public anon key only. The service role key never ships in any app or page.
- **A dedicated FitBritt project** under your personal account, never Homewood or any client's organization.
  - The Supabase CLI on this Mac may be logged into another account, so development uses only local commands (`supabase start`, `supabase test db`). Nothing is linked or logged in.
  - Another local Supabase project on this Mac uses the default ports, so FitBritt's local stack runs on its own (55321 to 55329) and leaves the other one alone.
- **Live workouts** use Postgres changes on `live_events` over Realtime. Each entry gets an id made on the device plus a per-person sequence number. If the connection drops, both people keep training on their own devices and resend later, and the database's unique key turns any resend into a no-op (`mergeEvents` in [partner.ts](../src/domain/partner.ts)).
- **Location:** a gym name typed by hand. No GPS and no continuous tracking. "I'm here" is a button, not a sensor.

## 3. Database schema

Defined in [the migration](../supabase/migrations/20261218000000_gym_ratz.sql).

| Table | Holds | Who can read | Who can write |
| --- | --- | --- | --- |
| `profiles` | Display name, optional photo path | Yourself; your active partner | Yourself |
| `private_backups` | Encrypted backup, which the server can't read | Yourself only | Yourself only |
| `invitations` | **Hash** of a single-use token, 72 h expiry, status | The inviter | Through functions only |
| `partnerships` | Two people, active or ended | The two people | Through functions only |
| `sharing` | Each person's choices: schedule, completions, presence, weights, reps. Weights and reps start **off** | Active partners | Each person, their own row |
| `blocks` | Who you blocked | Yourself | Yourself |
| `shared_workouts` | Date and time with time zone, gym label, workout, weekly repeat, status, link to the plan it replaces | Active partners | Propose: yourself. Accept or decline: the other person |
| `nudges` | One of five set messages | Active partners | Yourself, if you share presence |
| `live_sessions` | Mode (together, alternating or parallel), open or ended | Active partners | Active partners |
| `live_events` | Joined, exercise, set, skip, substitute, pause, resume, left and ended. Load and reps are optional | Session members | **Your own entries only, never edited or deleted.** Load and reps are refused unless you share them |
| `reactions` | Five emoji on a shared item | Active partners | Yourself |

**Deliberately absent:** there are no columns for body weight, goals, medications, medical history, restrictions, nutrition, reflections, private achievements or the reason for a pause. They can't leak because the server has nowhere to put them.

**Functions** (`security definer`, signed-in callers only):

- `create_invitation`: returns the token once and stores only its SHA-256 hash. At most 5 can be pending.
- `accept_invitation`: requires sign-in. Refuses expired, used, revoked, blocked and self invitations.
- `decline_invitation`, `revoke_invitation`, `end_partnership`.
- `block_person`: ends the partnership too.
- `export_my_data`: only your own rows.
- `delete_my_account`: cascades through every table.

**Access checks:** every partner check goes through `is_member()`, which reads the partnership's status and blocks live. Ending or blocking therefore cuts access on the next request, with no cache to expire.

## 4. Authentication

- **Email sign-in with a one-time code or magic link.** There is no password to forget, and recovery is simply signing in again by email.
- A **display name** is required (1–40 characters). A photo is optional and stored privately, shown only to an active partner.
- **Preferences** stay on the device. Only the sharing choices live on the server, because the server must enforce them.
- **No searchable profiles.** You can't look anyone up by name or email. The only way to connect is an invitation you send through the share sheet, a copied link or a QR code. Accepting it requires being signed in.
- **Production needs a custom SMTP sender.** Supabase's built-in email is for testing, with tight limits. A free tier sender such as Resend (3,000 emails a month, 100 a day) is plenty for two people.
- **Sessions** use Supabase's short-lived access tokens with refresh. On the web, they're kept in the browser's storage for this site. On native, they'd be kept in SecureStore.

## 5. Privacy and data migration

**Private by default:**

- Body weight, weight-loss goals, photos, medications, medical history, health restrictions, nutrition, reflections and private achievements never go to the shared layer.
- The only things shared are what a person switches on, and every switch is enforced by the database, not just the app.

**Each person's training stays their own:**

- Recommendations always come from each person's own profile.
- A partner's working weights, resistance increases, restrictions, medical information, mobility limits and recommended intensity are never inherited.
- An exercise approved for one partner never becomes approved for the other.
- In a shared session, each phone runs its owner's Strength for Life plan. The other person's choices only show as "Ben: Goblet squat, set 2".
- If a symptom stop happens, the partner sees **paused**. The reason never leaves the device; the table has no column for it.

**Moving existing data (only with your consent):**

1. Signing in uploads nothing. The app asks separately: "Back up your FitBritt data to your account?" The default is No.
2. Before anything is uploaded, the app writes a local backup file and confirms it can be read back.
3. The backup is encrypted **on the device**:
   - A random AES-GCM 256-bit key encrypts the data.
   - That key is wrapped with a key derived from a passphrase you choose (PBKDF2 with SHA-256, 600,000 rounds, random salt), using WebCrypto.
   - The server stores only ciphertext, the wrapped key, the salt and the IVs.
   - Without the passphrase, nobody can read it, including the database owner, and it can't be recovered. The app will say so plainly.
4. The private backup and shared workout data are separate tables with separate rules. A backup is never readable by a partner.
5. Local-only use keeps working forever. Signing out removes the account session, not the data on the device.
6. **Export** returns everything the server has about you. **Delete account** removes it all through cascading deletes.

**No real health data in testing.** Tests use three fictional people, Ava, Ben and Cal, with `example.test` emails.

## 6. Estimated operating costs

Checked against the official pricing pages on 18 December 2026. Confirm before approving, because prices change.

| Item | Free option | If outgrown |
| --- | --- | --- |
| Supabase | **Free plan: $0.** 50,000 monthly active users, 500 MB database, 1 GB file storage, 5 GB egress, up to 2 active projects. **Pauses after 1 week without activity.** No backups. | Pro: **$25/month**. No pausing, daily backups, 8 GB database. |
| Email sender (Resend) | **Free: $0.** 3,000 a month, 100 a day. | Paid plans from about $20/month. Not needed for two people. |
| Vercel | Already in use on your personal account. No change. | — |

**Expected cost for two people is $0 a month.** The catch is that a free project pauses after a quiet week. It wakes when restored from the dashboard, and live workouts won't work while it's paused. If that becomes annoying, Pro at $25 a month is the fix. That's your decision; nothing will be bought without your approval.

## 7. Phased implementation

Each phase ships behind an off-by-default Gym Ratz switch, with full regression checks. The app without an account stays exactly as it is.

| Phase | What | Status |
| --- | --- | --- |
| 0 | Audit, plan, local schema, RLS, attack tests, partner rules | **Done locally** |
| 1 | Accounts: sign-in screen, display name, encrypted backup with consent, export, delete account | Next. Needs the Supabase project and email sender approved |
| 2 | Partnerships: invite by share sheet, link or QR; accept, decline, revoke, remove and block; sharing switches. Gym Ratz card on Workout | After 1 |
| 3 | Plans: propose, accept, suggest another time, cancel and weekly repeat, respecting time zones, quiet hours, Shabbat and the weekly rhythm. The five nudges, each optional | After 2 |
| 4 | Live workouts: Train Together, Alternating Sets, Parallel. Each person's own rest timer and entries. Continue alone if disconnected, then merge | After 3 |
| 5 | Strength for Life in pairs: same pattern, each person's own exercise and numbers. Paused with no reason shown | With 4 |
| 6 | Shared dashboard: next workout, history together, encouragement, reactions, milestones (first, 5, 10, 50, one month). No leaderboards and no comparisons | After 4 |
| 7 | Privacy review: rerun the attack tests against the real project, check that revoking cuts access in the app, review the sharing screen | Before launch |
| 8 | Design: geometric rat mark built from the incremental block motif, charcoal and lime, one-handed controls | Through 2 to 6 |
| 9 | Two fictional test accounts covering every scenario, full regression run, then your approval to ship | Before launch |

**Shabbat and rhythm:** shared plans and nudges go through the same quiet-time rules as reminders. Nothing is proposed or nudged during Shabbat Mode, and a partner sees "resting" rather than any detail.

## Local development

```bash
supabase start        # local Docker stack on ports 55321-55329; never login or link
supabase test db      # 48 security tests: strangers, expiry, single use, consent, revoke, block, delete
supabase stop         # stop only this project's containers
npm run check         # app tests, including the partner rules
```

**What the database tests try and fail to do:**

- Read profiles, invitations, partnerships, sharing choices or backups while signed out or as a stranger.
- Accept a guessed, used, expired, revoked or own invitation.
- Accept while blocked.
- Change a partner's sharing choices.
- Write as a partner, or edit or delete a partner's entries.
- Send weights or reps before opting in.
- Save a resent entry twice.
- Accept your own proposal.
- See anything after a partnership ends or a block.
- Keep data after deleting an account.
