# Gym Ratz phase 1: setting up the preview

How to give the preview build a real account server, so accounts can be tried on an iPhone. Production stays as it is: these steps don't touch it.

Everything here is free. If any screen asks for a card or an upgrade, stop and check before going on.

## 1. A FitBritt organization and project in Supabase

Use your own Supabase login, but give FitBritt an organization of its own. Then it shares no projects, members or billing with anything else you have there.

1. Open the Supabase dashboard and sign in.
2. Open the organization menu at the top left, then choose **New organization**.
   - Name: `FitBritt`
   - Type: Personal
   - Plan: **Free**
3. In the FitBritt organization, choose **New project**.
   - Name: `fitbritt`
   - Database password: generate one and save it in your Passwords app. It's only used from your computer, to set up the tables (step 2). It never goes in the app.
   - Region: East US (North Virginia)
   - Compute: the free one
4. **If it says you've reached the free project limit:** Supabase allows two active free projects per person, across all your organizations. Stop there and tell me. Don't pause or delete anything belonging to another project to make room unless you decide to.

**Note:** free projects pause after a week without use. A paused project wakes up when you choose **Restore** on its dashboard. Your data is kept.

## 2. Create the tables and security rules

The tables come from the files in `supabase/migrations`, applied from your computer. That way the project records which ones it has, and later ones apply cleanly. Don't also paste them into the SQL Editor, or they'd be applied twice.

There's no `supabase login` or `link`: those would sign the Supabase CLI in to every organization on your account. Instead, the database password goes in a private file on your computer, used only for the FitBritt project.

1. Open `supabase/.env.hosted.local` in the project folder. Git ignores this file, so it never reaches GitHub.
2. Paste the database password right after `SUPABASE_DB_PASSWORD=`, then save. If you don't have it, reset it in **Project Settings**, then **Database**. Don't send it to anyone, including me.
3. Run these in order. Each one names the project it's about to use, and none of them prints the password.

| Command | What it does |
|---|---|
| `npm run db:hosted:status` | Lists which migrations the project already has |
| `npm run db:hosted:plan` | Shows what would be applied, without changing anything |
| `npm run db:hosted:push` | Applies them |
| `FITBRITT_PUBLISHABLE_KEY=sb_publishable_… npm run db:hosted:check` | Checks from the outside, as a signed-out visitor, using only the public key |

The check confirms these things:
- All 11 tables exist, and each one refuses a visitor outright ("permission denied"). That refusal is the intended answer, not an error.
- A visitor can't create a profile, save a backup or create an invitation.
- Profile photos have no public address.
- There's no sample `todos` table.

The scripts work only on FitBritt's project, `hhpbvhtvctqvoiiifoih`, and connect through Supabase's IPv4 session pooler.

`node scripts/hosted-db.mjs schema <file> [schemas]` saves the database's structure (never its data) to a file, for checking access rules.

### Table access

New Supabase projects don't give the app's roles any access to new tables. So [the table access migration](../supabase/migrations/20261222000000_table_access.sql) states it for every table:

- **Signed-out visitors:** nothing on any table.
- **Signed-in people:** only the actions and columns the app needs. For example, a backup can be read or removed, but only written through `save_backup`. Live workout entries can be added, never changed or removed.
- **Nobody:** gets `TRUNCATE` (wiping a whole table), which would skip row-level security.
- **Tables added later:** start with no access, so each new migration has to grant what it needs.

Row-level security still decides which rows: your own, and a partner's only while the partnership is active and they've chosen to share. [The access tests](../supabase/tests/access.test.sql) pin down every grant.

## 3. A sender for sign-in codes

FitBritt signs in with a six-digit code, because on iPhone a sign-in link opens in Safari instead of the Home Screen app.

New free Supabase projects can't change their email wording until they send email through their own sender. Without that, they can only send a link. The free route that needs no web domain is a Gmail account just for FitBritt.

1. Create a new Google account, such as a "FitBritt" Gmail address. Using a separate address means people who get codes never see your own.
2. In that account, turn on **2-Step Verification**: Google Account, then Security.
3. Make an **App password**: Google Account, then Security, then App passwords. Name it "Supabase FitBritt". Google shows a 16-letter password once. Paste it straight into the next step, and don't send it to anyone, including me.
4. In Supabase, open **Authentication**, then **Emails**, then **SMTP Settings**, and turn on **Custom SMTP**.
   - Sender email: the new Gmail address
   - Sender name: `FitBritt`
   - Host: `smtp.gmail.com`
   - Port: `587`
   - Username: the new Gmail address
   - Password: the app password
5. In **Authentication**, then **Emails**, then **Templates**, change two templates: **Magic link** and **Confirm signup**.
   - Subject: `Your FitBritt sign-in code`
   - Body: paste [the code email](../supabase/templates/code.html)
6. In **Authentication**, then **Sign In / Providers**, then **Email**:
   - Email provider: on
   - Confirm email: on
   - Email OTP expiration: `600` seconds
   - Email OTP length: `6`

Gmail sends up to about 500 emails a day, which is far more than two people need. Sending stays free.

## 4. What to send me

Open **Project Settings**, then **API Keys**. Copy two things:

- **Project URL:** for example `https://abcdefghijkl.supabase.co`
- **Publishable key:** starts with `sb_publishable_`. It's designed to be public, and it ships inside the app.

**Never send:**

- the secret key (`sb_secret_…`)
- the service role key
- the database password
- the Gmail app password

FitBritt doesn't use any of them, and none of them ever goes in the app.

With those two values, I add them to Vercel for the preview branch only and start a preview deployment. Production has no account server and stays exactly as it is.

## 5. Testing on your iPhone

The preview has its own address, separate from fitbritt.vercel.app, so its data is separate too. Nothing from your installed FitBritt is there.

1. Open the preview link in **Safari**. Vercel may ask you to sign in to Vercel first, because previews are private. Use your personal Vercel account.
2. On the welcome screen, choose **Start with sample data (preview)**. This uses fictional data only.
3. Go to Profile, then Account, then **Sign in or create an account**. Enter your email, then type in the code you receive.
4. Add a display name and, if you like, a photo.
5. Choose **Set up encrypted backup**. Turn on the switch, then choose a passphrase and save it in Passwords.
6. On a computer, open the same preview link and choose **I already have a FitBritt account**. Sign in and unlock with the passphrase. The sample data appears there.
7. Log something on one device. On the other, open Account and choose **Sync now**, or just reopen the app.

**About installing the preview:** an app added to the Home Screen keeps its own storage, separate from Safari. Because previews sit behind Vercel's sign-in, an installed preview may stop at that sign-in. Test in Safari first. If you want to try the installed version too, I can show you how to share the preview with a link that skips the Vercel sign-in.

**Don't set up reminders in the preview.** Its reminder server isn't configured, on purpose, so it can't affect your real reminders.

### Watch for: "The browser's storage stopped answering"

Seen once in five automated runs in WebKit, Safari's engine, on 22 December 2026. It happened while choosing **Encrypt and back up**, on a run that started while the computer was busy. The other four runs passed. It hasn't been seen on an iPhone yet.

**What it means:** FitBritt gives each on-device storage step 8 seconds. If Safari doesn't answer in time, FitBritt stops and shows this message rather than guessing whether the step finished.

**Is the data safe?** Nothing is lost:
- the backup isn't uploaded
- the full copy on the device stays as it was
- the step can simply be tried again

**On your iPhone, if you see it:**
1. Note what you tapped and roughly how long it took.
2. Tap **Encrypt and back up** again.
3. If it keeps happening, close Safari completely, then reopen the preview.
4. Tell me whether it happened once or keeps coming back, and whether Low Power Mode was on.

If it shows up on the iPhone, the fix is to give that step longer or make it smaller. That needs a code change, not a setting.

## When it's time to use your real data

Wait until you've approved it. Then accounts ship to fitbritt.vercel.app, and on the installed app you sign in and choose **Set up encrypted backup**. Before anything is sent:

- A full copy is kept on the device.
- The data is encrypted on the device first.
- Nothing is uploaded until you turn on the switch.
