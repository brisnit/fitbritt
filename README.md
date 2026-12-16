# FitBritt

**Bit by bit.** A personal app for workouts, meals, weight and getting through rough days. It runs on iPhone and Android, works offline, and needs no account or paid service.

- **Today** shows one clear next move, the day's plan, and a button for rough days.
- **Workout** runs three sessions a week on gym machines, with a short version of each. It remembers seats, pins and weights per machine, and saves after every set.
- **Food** plans meals as portions on a plate. There are no calories or macros.
- **Progress** covers the weight trend, gym history, milestones, calendar and weekly review.
- **Coach** answers from simple rules on the phone. It isn't AI, and nothing typed is sent anywhere.

## Run it on your iPhone with Expo Go (free)

You need Node 24 (or 22.13 and later 22 releases), and the phone and computer on the same Wi-Fi.

1. Install **Expo Go** from the App Store.
2. On the computer:
   ```bash
   git clone https://github.com/brisnit/fitbritt.git
   cd fitbritt
   npm install
   npx expo start
   ```
3. Scan the QR code with the iPhone camera. If the phone can't connect, stop the server and run `npx expo start --tunnel`.

Know before you rely on it:

- The computer has to be running the server when you open the app.
- Expo Go can't encrypt the database. Your data is protected by the phone's passcode only.
- Data belongs to Expo Go. Deleting Expo Go deletes it, so use **Profile > Your data > Export a backup**.
- Expo Go must support this project's SDK (58). On Android, use a development build to test reminders.

For a quick look in a browser, run `npm run web`. Reminders, haptics and the camera don't work there.

## Install it as its own app

An installed build has its own icon, works without the computer, and encrypts the database. Export a backup from Expo Go first, then restore it in the installed app.

### iPhone, with EAS

Needs a free Expo account and a **paid Apple Developer membership** ($99 a year in the US). Expo's free plan includes 15 iPhone builds a month.

Run these in a normal terminal, because they ask questions:

```bash
npm run ios:device     # once per iPhone
npm run ios:build
```

1. `ios:device` signs in to Apple, shows your team and asks you to confirm it. It then offers ways to register. Choose **Website**, open the link on the iPhone in Safari, and install the profile in Settings.
2. `ios:build` confirms the team again and creates the certificate and profile. Pick your iPhone when asked.
3. When it finishes, open the build link on the iPhone and tap Install.
4. Turn on **Settings > Privacy & Security > Developer Mode** and restart when asked.

Use these commands instead of running `eas` directly. `eas` suggests the last Apple ID used on the computer, and picks a team without asking if there's only one. These commands refuse a saved Apple ID and any team that isn't an Individual one.

To update, run `npm run ios:build` again and install over the top. Your data stays. A newly added iPhone needs a new build.

The project belongs to the `brisnit` Expo account. If you fork this, replace `owner` and `extra.eas.projectId` in `app.json`, and the values in `scripts/iosGuard.js`.

### iPhone, without the paid membership

Needs a Mac with Xcode and a free Apple ID.

```bash
npx expo run:ios --device --configuration Release
```

If signing fails, run `npx expo prebuild --platform ios`, open the project in `ios/` with Xcode, and pick your personal team under Signing & Capabilities. Free signing expires after 7 days, so you'd reinstall weekly. The data stays if you don't delete the app.

### Android

```bash
npx eas-cli@latest build --platform android --profile preview   # gives you an APK
```

### Web, on Vercel

`vercel.json` has the build, routing and headers the browser database needs. In Vercel, choose **Add New > Project**, import this repository and deploy. Each push to `main` then redeploys.

The web version is good for demos and quick looks, not as your main copy:

- Data stays in that one browser, unencrypted. It doesn't sync with your phone, and the browser may clear it. Export backups.
- There are no reminders or haptics, and photos may not survive a reload.
- Anyone with the link can open the app, but they get their own empty copy and can't see your data.
- Use one tab at a time. A second tab can't open the database.

### Build profiles

| Profile | Use |
|---|---|
| `development` | Development build for a real device. Start it with `npx expo start --dev-client` |
| `simulator` | Development build for the iOS Simulator |
| `preview` | The one to install and use |
| `production` | Store builds. Nothing here submits to a store |

## Privacy

- Everything is stored on the phone. The app has no server, analytics or API keys.
- Installed builds encrypt the database with SQLCipher, with the key in the Keychain or Keystore. **Photos are stored as ordinary files in the app's private folder**, not inside the encrypted database.
- **Backup files aren't encrypted.** Keep them somewhere private, and never in this repository. `.gitignore` covers the default names.
- Reminders say only "You have a reminder" until you change that.
- Erase removes the database, its key and the photos.
- Demo mode uses a separate database with made-up data.

## Safety rules in the code

These are deliberate. Keep them when changing things.

- The app never suggests a starting weight, and never works one out from body weight, age or appearance.
- Going heavier always needs a confirmation.
- A missed workout is moved or dropped, never doubled up.
- With a health condition turned on, workout suggestions stay off until a clinician has cleared it.
- Stopping for a symptom ends the session and pauses exercise prompts until the person turns them back on.
- The sauna option is off until a clinician has cleared it, and is never described as weight loss.

## How it's built

Expo SDK 58, React Native, TypeScript, Expo Router, SQLite, Reanimated and Lucide icons.

| Folder | What's there |
|---|---|
| `src/domain` | Rules with no React or device code: scheduling, sessions, food, reminders, coach |
| `src/content` | Exercises, meals and ingredients |
| `src/data` | Schema, migrations, storage, backup, sample data |
| `src/state` | `actions.ts` is the only way screens change data. `selectors.ts` is how they read it |
| `src/services` | Device features: database, reminders, photos, files, haptics |
| `src/components`, `src/theme` | Design system |
| `src/app` | Screens |

- **Dates** are local `YYYY-MM-DD` strings and times are minutes after midnight, so travel and daylight saving don't shift the plan.
- **Writes** go through `store.write`, which runs one transaction at a time. Read whatever decides a write inside it.
- **Database changes** need a new migration at the end of the list in `src/data/migrations.ts`. Never edit an old one.
- **An AI coach** could be added behind the provider interface in `src/domain/coach.ts`. It would need its own server and the person's consent.
- **The weight chart** is drawn with `react-native-svg` and D3. Plates and muscle maps are original drawings.

```bash
sh scripts/icons.sh            # redraw the icons and splash
npm run check                  # types, lint and tests
npx expo-doctor                # dependency and config problems
npx expo install <package>     # add a library (not npm install)
```

## Still to test on a real device

The tests run against a real SQLite database, and the main journeys were walked through in a phone-sized browser. **Nothing has been confirmed on an iPhone, an Android phone or a simulator yet.** Work through [the device checklist](docs/device-testing.md) before relying on it.

## Limits

FitBritt supports habits. It isn't a medical device and can't clear anyone for exercise. Exercise steps, portions and meals are general guidance that no clinician has reviewed. Emergency links use US numbers (911 and 988).
