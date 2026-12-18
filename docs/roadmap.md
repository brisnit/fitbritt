# FitBritt roadmap

## Done • What I Can Do Now

A section on Progress for everyday wins that have nothing to do with the scale. Pick a prompt (getting out of a chair more comfortably, knees moving more comfortably, walking farther, finishing a workout with less fatigue, a new movement feeling natural, a first kettlebell workout) or write your own. Entries can be backdated up to a year, the full history is one tap away, and a different weekly reflection question appears until you log a win that week. Wins are stored as personal milestones, so backups, Milestones and existing history stay consistent, and the list stays visible when weight is hidden.

## Done • Exercise Experience 2.0

74 exercises, 15 with verified video demonstrations (wger, CC BY-SA 4.0), a labelled diagram and tips for the rest, Train within my range, kettlebell collections, hinge and squat variations, per-setup history and offline downloads.

## Done • Reminders

Web push reminders run on Vercel (private Blob storage and Queues, inside the included Pro credit). Setting up a device needs a private setup code, kept out of the code and out of the app. Tested end to end in desktop Chrome. Not yet tested on an iPhone.

## Done • Interim demonstrations

22 exercises have a video and 10 have start and finish drawings. The new videos are 7 kettlebell clips by Taco fleur (Wikimedia Commons). The drawings come from Everkinetic. Every one was checked by eye against its exercise, and each is credited on screen under its CC BY-SA licence. Barbell Romanian deadlift, calf press, farmer's carry and bent-over kettlebell row were left out because the only licensed material shows a different movement.

## Done • Strength for Life

Strength for Life is the main approach for new installs. It's built on seven movements: squat, hinge, lunge, push, pull, rotation and anti-rotation, and gait and carries. All 86 exercises are classified by hand, and isolation work stays as "supporting". There are three full-body workouts, built only from options that suit your range settings: A Foundational Strength, B Movement and Stability, C Everyday Strength.

Movement Balance appears on the Workout and Progress screens. Each movement has its own page. You can defer a movement, save it for later or mark it to discuss with your physical therapist. Movement wins and check-ins are logged, and a monthly reflection is written only from what you logged. Existing installs stay on their current plan until you choose to switch, and switching saves your current workouts as collections first.

## Done • My Weekly Rhythm

**MY WEEKLY RHYTHM**
Six days of movement.
One intentional day of rest.
Strength for life.

- **Each day has its own plan:** activity, time (exact, part of the day, a window or anytime), duration, place, workout, reminders, an easier alternative, and optional extra activities.
- **Six-day preset:** strength on Monday, Wednesday and Friday at 6:00 AM, flexible days on Sunday, Tuesday and Thursday, and rest on Saturday.
- **Flexible days** ask what fits and how much time you have, and offer ideas within your range settings.
- **Changes** apply to one date or to every week, without disturbing the workout rotation.
- **Quick activity logging** covers 13 kinds, with optional distance, effort, comfort and notes, and works for earlier days.
- **Separate weekly goals:** active days (default 6), strength sessions (default 3), gym visits, and intentional rest.
- **Shabbat Mode** (or a general weekly rest) runs from set times or from minutes around a sunset worked out on the device, ending at sunset, nightfall or a set time. It follows local time, including daylight saving.
  - Exercise reminders stay quiet, and food and other reminders are your choice.
  - No workouts are scheduled, nothing needs making up, and snoozes respect the boundary.
  - Today becomes a quieter screen.
- **Ready for Apple Health and Health Connect:** activities carry a source and that source's id, so imports can't create duplicates.

## Now

- Demonstrations for the 12 new Strength for Life exercises, which cover lunge, rotation and gait. Treadmill walking and seated rotation also need demonstrations.
- Demonstrations for the remaining 42 exercises. Original FitBritt animations (concepts made in Blender, not yet published) need a professional movement review before any are shipped.

## Next

- Let people compare two notes about the same movement over time.
- Offer a first kettlebell workout celebration when a completed session confirms one. Keep comfort and fatigue self-reported.

## Later

- Apple Health and Health Connect imports into the activity log, matched by source id so nothing is counted twice.
- A native Apple Watch companion app. It would cover walking distance, walking consistency, workout duration, activity history, Strength for Life sessions, movement pattern history, rest timers, exercise completion and comfort ratings you enter yourself. The PWA keeps working without it.
- Workout controls and rest timers on the wrist.
- Automatic activity tracking.
- Post-workout check-ins for energy, knee comfort, difficulty and confidence.
- A monthly reflection on mobility and functional progress.
- Secure cloud backup, encrypted on the device first. This is part of Gym Ratz phase 1.
- An original, FitBritt-branded 3D anatomical exercise library.

## Planned • Gym Ratz

**GYM RATZ. Better together.** A private workout partnership for two. See [gym-ratz.md](gym-ratz.md).

- **Phase 1, accounts:** built and tested locally on the `gym-ratz-phase-1` branch. It covers:
  - passwordless email codes, staying signed in, and a display name and photo
  - guest mode
  - encrypted backup that needs your consent
  - sync between devices, with each account kept separate
  - export and deletion

  65 database security tests and two-device browser tests pass. The preview is waiting on the FitBritt Supabase project and email sender (see gym-ratz-setup.md). Production has no accounts.
- **Phase 2, invitations:** prepared. Invites go by text message, email, share sheet, link or QR code through your own apps, at no cost. The link's token never reaches a server.
- **One-phone partner mode:** train together when only one person has the phone. The guest's sets are kept apart from your history and never shape your recommendations.
- Then: accounts, invitations, shared plans, live workouts (Train Together, Alternating Sets, Parallel), and a shared dashboard.
- Private by default, and nobody inherits a partner's weights, restrictions or approvals.

## Device checks

Save a walking win, a custom win and a backdated win, reopen offline, check Milestones and verify backup restore. Confirm duplicate taps do not create two wins. Test large text, VoiceOver and keyboard access on iPhone.
