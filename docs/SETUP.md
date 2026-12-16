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

## 9. Install it as a real iPhone app (optional)

Expo Go is perfect while building. To install Pulse as its own app with its own icon, or publish it on the App Store, you need an **Apple Developer Program** membership. Expo's cloud service can then build the iOS app for you without a Mac:

```bash
npx eas-cli@latest login
npx eas-cli@latest build:configure
npx eas-cli@latest build --platform ios
npx eas-cli@latest submit --platform ios      # uploads to TestFlight / App Store Connect
```

Change `ios.bundleIdentifier` in `app.json` (currently `com.yourname.pulse`) to something unique first.
