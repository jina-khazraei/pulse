# Setting up Pulse

You don't need a Mac. You develop on Windows (or any computer) and run the app on your iPhone with the free **Expo Go** app, or build an Android APK in the cloud.

## 1. What you need

| | |
|---|---|
| Node.js | Version 22.13 or newer (LTS). Check with `node -v` |
| iPhone | Install **Expo Go** from the App Store |
| Supabase | Free account at [supabase.com](https://supabase.com) |
| Anthropic API key | From [console.anthropic.com](https://console.anthropic.com). Needed only for photo and text estimates |

## 2. Install the project

```bash
cd pulse
npm install
```

## 3. Set up Supabase

1. Create a new project in the Supabase dashboard.
2. Open **SQL Editor**, paste the contents of `supabase/migrations/0001_init.sql`, and click **Run**. Then do the same with `supabase/migrations/0002_cycle_and_steps.sql`, `supabase/migrations/0003_meals_recipes_labels.sql`, `supabase/migrations/0004_profile_photos.sql`, `supabase/migrations/0005_workouts.sql` and `supabase/migrations/0006_ai_limits.sql`. These create the tables and the security rules that keep each user's data private.
3. Open **Authentication → Sign In / Providers → Email**. For quick testing you can turn off **Confirm email**, so new accounts can sign in straight away. Turn it back on before you share the app with others.
4. Open **Project Settings → API Keys** and copy the **Project URL** and the **publishable key**.

## 4. Deploy the AI function

The photo and text estimates run in a Supabase Edge Function, so your Anthropic API key stays on the server and never ships inside the app.

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF      # the part before .supabase.co in your URL
npx supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
npx supabase functions deploy analyze-meal
npx supabase functions deploy workout-video
```

Optional: choose the model with `npx supabase secrets set CLAUDE_MODEL=claude-haiku-5-5`. The default is `claude-sonnet-5-5`. Haiku is cheaper per photo; Sonnet is usually better at recognising dishes and judging portions.

Only signed-in users of your app can call these functions, so strangers can't spend your API credits.

### Daily AI limits

Every AI request (photo, description, label, recipe or workout video) is counted. By default one account gets **20 a day**, and all accounts together get **300 a day**. Days are counted in UTC. Past the limit, the app says so and everything else keeps working (search, barcodes, quick add, saved meals).

- To change the limits, open **Table Editor → ai_limits** in Supabase and edit the single row.
- The functions need `0006_ai_limits.sql` to be run first. Without it they refuse AI requests instead of running unlimited.
- As a backstop, set a **monthly spend limit** on your key in the [Claude Console](https://console.anthropic.com).
- Before sharing the app, turn **Confirm email** back on (step 3), so one person can't make many accounts.

### If Pulse stops loading

Supabase pauses Free Plan projects after 7 days without activity, and Pulse stops working until it's resumed. Open the Supabase dashboard, select the project and click **Resume project**: everything comes back as it was. Using the app at least once a week keeps it awake.

### Optional: free YouTube key (for Workouts)

Without it, Workouts still works for TikTok, YouTube and Instagram links. With it, Pulse also reads YouTube descriptions (which often list the moves) and shows YouTube Shorts under **More like this**.

1. Go to [console.cloud.google.com](https://console.cloud.google.com), sign in with a Google account and create a project (for example "Pulse"). No payment card is needed.
2. Open **APIs & Services → Library**, search for **YouTube Data API v3** and click **Enable**.
3. Open **APIs & Services → Credentials → Create credentials → API key** and copy the key.
4. Recommended: click the key, choose **Restrict key**, tick **YouTube Data API v3** and save.
5. Store it on the server (it never goes into the app):

```bash
npx supabase secrets set YOUTUBE_API_KEY=AIza...
```

The free allowance is about 100 searches a day. Pulse keeps each category's suggestions for the day, so one person won't come close.

## 5. Add your keys

Copy `.env.example` to `.env` and fill in the Supabase URL and publishable key from step 3.

## 6. Run it on your iPhone

```bash
npx expo start
```

A QR code appears in the terminal. Open the iPhone **Camera** app, point it at the QR code and tap the banner. The app opens in Expo Go.

Your phone and computer need to be on the same Wi-Fi. If they can't see each other (some university or office networks block it), run `npx expo login` once and then `npx expo start --tunnel`.

Edit any file in `src/` and the app reloads on your phone instantly.

## 7. Use it without your laptop (free, via Expo Go)

The project is set up so Expo Go can load a published copy from Expo's servers (`runtimeVersion` uses the `sdkVersion` policy, which matches Expo Go).

```bash
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest env:set --name EXPO_PUBLIC_SUPABASE_URL --value https://YOUR-REF.supabase.co --environment production --visibility plaintext
npx eas-cli@latest env:set --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value YOUR_PUBLISHABLE_KEY --environment production --visibility plaintext
npx eas-cli@latest update --branch main --environment production --message "Pulse v1"
```

Open the website link the last command prints, scan the QR code with your iPhone Camera, and open it in Expo Go (signed in with the same Expo account). Re-run the last command whenever you change the app. Expo Go supports one SDK at a time, so when Expo Go moves to a newer SDK, upgrade the project or switch to a standalone build.

## 8. Install it on an Android phone (APK file, free)

This builds Pulse as a normal Android app file (APK) that installs without Google Play or Expo Go. Expo's servers do the build; no Android Studio needed.

1. Make sure steps 3–7 are done (the environment variables from step 7 are what the build uses).
2. Build it:

   ```bash
   npx eas-cli@latest build --platform android --profile preview
   ```

   When asked **Generate a new Android Keystore?**, answer **Yes**. The free build queue takes roughly 10–30 minutes. At the end you get a link and a QR code.
3. Install it on the phone: open the link on the phone and download the APK, or download it on your computer and send the file to the phone (for example in WhatsApp or Telegram). Tap the file, allow **Install unknown apps** for the app you opened it from, then tap **Install**. If Play Protect warns that it doesn't recognise the app, choose **More details → Install anyway**.
4. Open Pulse, pick the language on the sign-in screen, and create an account.

**Updates:** the APK follows the same `main` update branch as Expo Go, so one command updates both phones (leave out `--platform ios`):

```bash
npx eas-cli@latest update --branch main --environment production --message "What changed"
```

The Android app downloads the update when opened and uses it from the next launch. Only changes to native settings (new permissions, new native libraries) need a new APK build.

**Steps on Android** come from **Health Connect** (built into Android 14 and later, a free app on older phones). The first time the Diary opens, Pulse asks for permission to read steps. Health Connect collects steps from the phone, Samsung Health, Google Fit or a watch. If Pulse shows 0 steps, open Samsung Health (or Google Fit) and turn on sharing with Health Connect.

`android.package` in `app.json` is `com.jina.pulse`. If you ever publish on Google Play, that name can't change afterwards.

## 9. Install it as a real iPhone app with TestFlight (optional)

Expo Go is perfect while building. A real iPhone build gives Pulse its own icon and lets you share videos straight from TikTok, YouTube or Instagram to Pulse. Expo's servers build it, so no Mac or Xcode is needed. You install it on your iPhone through Apple's **TestFlight** app.

**What you need first**

- An **Apple Developer Program** membership (99 USD a year) at [developer.apple.com/programs](https://developer.apple.com/programs/). Your Apple Account needs two-factor authentication. Approval can take up to two days.
- The **TestFlight** app from the App Store on your iPhone.
- Steps 3–7 done. The iPhone build uses the same EAS environment variables as the Android APK.

**Build and upload**

1. Build Pulse for the App Store and send it to TestFlight in one go:

   ```bash
   npx eas-cli@latest build --platform ios --profile production --auto-submit
   ```

   Sign in with your Apple Account when asked and enter the two-factor code. Answer **Yes** whenever it offers to create or reuse something for you (distribution certificate, provisioning profiles, push notification key, App Store Connect API key). EAS sets up two targets: the app (`com.jina.pulse`) and its share extension (`com.jina.pulse.expo-sharing-extension`), plus the app group `group.com.jina.pulse` that links them.
2. The first time, EAS creates the app in **App Store Connect** and asks for a name. The name must be unique on the whole App Store, so if **Pulse** is taken, try something like **Pulse: Calorie Tracker**. You can change it later.
3. The build takes roughly 15–40 minutes, then Apple processes the upload for another 5–30 minutes. You get an email when it's ready.
4. In [App Store Connect](https://appstoreconnect.apple.com) open **Apps → Pulse → TestFlight → Internal Testing**, create a group, and add yourself (and up to 100 people on your team). Internal testers don't need Apple's review.
5. On the iPhone, open the TestFlight invitation email or the TestFlight app and tap **Install**.

**Sharing to Pulse**: in TikTok, YouTube or Instagram tap **Share**, then **More** (the three dots) at the end of the app row, and pick **Pulse**. The first time, you can tap **Edit** there and add Pulse to your favourites. Pulse opens on **Add workout** with the link filled in.

**Updates:** the iPhone app follows the same `main` update branch, so the `eas-cli update` command from step 8 updates it too. Only native changes (new permissions or native libraries) need a new build. Run the same build command again; EAS raises the build number by itself.

**Before a public App Store release** (not needed for TestFlight with your own team): Apple asks for a privacy policy link, screenshots, and a way to delete your account inside the app.

`ios.bundleIdentifier` in `app.json` is `com.jina.pulse`, the same as on Android. Once the app is on the App Store it can't change. If Apple says the ID is already in use, change it in `app.json` before the first build.
