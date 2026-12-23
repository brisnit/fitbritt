# Browser tests

These test the FitBritt web app in real browsers (Chrome and WebKit, Safari's engine). They use fictional people and data only, and run against the **local** Supabase copy, never the hosted project.

```bash
supabase start                  # the local copy, on ports 553xx
cd e2e && npm install           # once; Playwright, kept apart from the app's own packages
node run.cjs                    # builds the preview app, serves it, runs Chrome then WebKit
node run.cjs webkit             # one browser
```

`accounts.cjs` checks these things:
- guest mode makes no account calls
- sign-up with an emailed code, a display name and a private photo
- nothing uploads before consent, and the server only ever holds the encrypted copy
- a second device unlocks with the passphrase and syncs both ways
- sign-in persists after the browser closes
- another account can't touch the device's data
- deleting an account works, and erasing a device never wipes the backup
- the screens fit 320 px wide

Afterwards `run.cjs` rebuilds the plain app, so `dist/` never keeps a build that points at the local copy.

## Known intermittent failure

On 22 December 2026, WebKit failed once in five runs: "The browser's storage stopped answering" during **Encrypt and back up**, on the run that started straight after Chrome. Four later WebKit runs passed, and storing keys in WebKit's on-device storage was checked separately and works. If it recurs, check how long the safety copy and key save take (`src/data/idb.ts` allows 8 s per transaction). See "Watch for" in [the setup guide](../docs/gym-ratz-setup.md).
