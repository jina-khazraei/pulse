<p align="center"><img src="docs/banner.png" alt="Pulse, a pink calorie tracker app with a heart-and-pulse icon" width="100%"></p>

<p align="center">
  <a href="../../releases/latest"><img src="https://img.shields.io/badge/Android-Download_the_APK-F29BB9?style=for-the-badge&logo=android&logoColor=white" alt="Download the Android APK"></a>
  <img src="https://img.shields.io/badge/Expo-React_Native-7A2348?style=for-the-badge&logo=expo&logoColor=white" alt="Built with Expo and React Native">
  <img src="https://img.shields.io/badge/Supabase-backend-ABEFD6?style=for-the-badge&logo=supabase&logoColor=7A2348" alt="Supabase backend">
</p>

# Pulse

A calorie and nutrition tracker for iPhone and Android, built with Expo (React Native) and Supabase.

## See it in action

<!-- DEMO VIDEO: on github.com, open this README, click the pencil, drag the .mp4 onto the line below (replacing it) and commit. GitHub turns it into a video player. -->
*Demo video coming soon.*

## What makes Pulse different: Workouts

Most health apps make you pick exercises from a list. Pulse keeps the workout videos you already save on **TikTok, Instagram and YouTube Shorts**. Copy a video's link and Pulse reads the caption, lists each move with its sets and reps, files the video under one of eight categories, and adds the calories to your day when you tick the moves off.

## Download for Android

Get the latest APK from **[Releases](../../releases/latest)**, open it on your phone and tap **Install** (allow *Install unknown apps* when Android asks). Then pick your language and create an account.

The AI features have a daily limit so the shared API budget stays predictable: each account can make 20 AI requests a day (photo, description, label, recipe or workout video), and 300 across everyone.

## Features

- **Food diary** by meal (breakfast, lunch, dinner, snacks) with calories, protein, carbs and fat
- **Personal calorie goal** from your age, height, weight, activity level and weekly goal
- **Photo estimates**: snap your plate and AI (Claude) identifies each food, estimates grams, calories and macros. You review and adjust before logging
- **Describe a meal** in plain words ("two eggs fried in butter, a slice of lavash") for an AI estimate
- **Barcode scanning** and **food search** using the free Open Food Facts database
- **Nutrition label scanner**: photograph the nutrition table on any package (any language) and the AI fills in the food for you to check and save. Offered automatically when a barcode isn't in the database
- **Saved meals**: save any diary meal or AI estimate (for example your usual breakfast) and log it again in one tap from Add food → Meals
- **Recipes**: type the ingredients once, the AI works out each one's nutrition, set servings and (optionally) the cooked weight, then log portions like any food
- **Custom foods**, **recent foods** for one-tap re-logging, and **quick add**
- **Exercise** logging (calories burned are added to your daily budget), **water** and **weight** tracking with charts
- **Workouts**: save exercise videos from TikTok, YouTube Shorts and Instagram. Copy a video's link and Pulse reads the caption, lists each move with its sets and reps (or time) and puts the video in one of eight categories. The cover is saved and tapping it opens the video in its own app. Tick moves off each day (or tap **Did it all**) and the calories go into your diary. Each category has **More like this** with YouTube Shorts and quick searches in TikTok and Instagram
- **Automatic step counting** from the iPhone's motion chip: it counts all day, even when Pulse is closed, and steps add calories to your daily budget (without double counting)
- **Period tracker**: calendar with logged and predicted periods, fertile window and estimated ovulation, plus daily flow, symptoms, mood and notes
- **Dark mode**: Automatic (follows your iPhone), Light or Dark, under **Me → Appearance**
- **Profile photo**: take or choose a photo in **Me**; it's stored privately in your Supabase project
- **English and Persian (فارسی)**: choose the language on the sign-in screen or later under **Me → Language**. Persian switches the whole app to right-to-left, Persian numbers, the Solar Hijri (shamsi) calendar with Saturday-first weeks, Persian reminders, and Persian food names from the AI
- **Reminders**: meal reminders (skipped when that meal is already logged), water breaks, period coming, fertile window and a weekly weigh-in. Turn them on under **Me → Notifications**. They're scheduled on the phone, so they arrive even when the app and your laptop are off

## Run your own copy

You don't need a Mac. You develop on Windows (or any computer) and run the app on your iPhone with the free **Expo Go** app.

---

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

---

## How the photo estimate works

1. The app resizes the photo to about 1024 px and sends it to the `analyze-meal` function.
2. The function asks Claude to list every food, estimate its weight in grams, and give calories and macros. It uses structured JSON output, so the response always has the same shape.
3. You see each item with a confidence dot (green, yellow, red). Change the grams and calories and macros rescale automatically. Remove anything wrong, then add everything to your diary.

Accuracy tips shown in the app: shoot from above, keep a fork or hand in frame for scale, and mention hidden oil, butter or sugar in the details box.

## Steps and cycle notes

- The first time you open the Diary, iOS asks for **Motion & Fitness** access. Allow it so steps are counted. If you said no, turn it on in Settings → Privacy & Security → Motion & Fitness.
- iPhones keep only the last 7 days of step history. Pulse saves each day to your database whenever you open it, so open the app at least once a week to keep a full history.
- Steps come from your iPhone only. Steps from an Apple Watch need Apple Health integration, which requires a standalone build rather than Expo Go.
- On Android, steps come from Health Connect (see step 8), which also includes watches. Health Connect keeps 30 days of history from before Pulse was given access.
- Steps add calories to your daily budget without double counting:
  - Your calorie goal already includes the walking your activity level assumes (4,000 steps for "Not very active", 7,500 light, 10,000 active, 12,500 very active). Only steps above that add calories.
  - Steps and exercise use *net* calories (above resting), because resting calories are already in your goal.
  - Walks and runs you log by hand are also seen by the phone, so the day gets whichever is higher, never both.
  - If most of your activity is walking, set your activity level to "Not very active" and let your steps do the rest.
- Cycle predictions use your last 6 cycles (or your typical lengths until two periods are logged). They are estimates and must not be used as birth control.
- Cycle data is health data. It lives only in your own Supabase project, protected by row level security.

## Workouts notes

- **Adding a video**: in TikTok or YouTube tap **Share → Copy link**, then open the Workouts tab. Pulse notices you copied something and shows a **Paste** button. It's the system Paste button, so iOS doesn't ask "Allow Paste?". You can also tap **+** and paste the link.
- **Instagram** doesn't let other apps read its posts (no caption, no cover). Copy the link as usual; Pulse then asks for a screenshot of the video with its caption showing. The AI reads the screenshot and it becomes the cover. The same screenshot option works for a private or deleted TikTok.
- **Sharing straight from TikTok's share menu** to Pulse needs a share extension, which Expo Go can't have. It becomes possible with a standalone build (step 8).
- **The checklist**: when the caption gives sets, reps or times, Pulse uses them. When it doesn't, the AI suggests beginner-friendly numbers and marks them **guess**. Tap the pencil on a video to change anything, including the category.
- **Calories**: each move uses its MET value, how long it takes (sets × reps × seconds per rep, doubled for "each side") and your latest weight, counted as *net* calories like other exercise. Rest between sets isn't counted. Short home videos burn modest amounts, often 20–40 kcal for a 4-move routine.
- Ticked moves are saved as exercise in the diary, so they count toward the day and show under **Exercise**. Removing one there unticks it. Every day starts unticked.
- Walking or jogging videos follow the step rule above: the day gets the higher of your steps or the logged walk, never both.
- Covers are copied into a private storage bucket (TikTok's own cover links expire). Deleting a video removes its cover, but calories you already logged stay.
- **More like this** searches YouTube Shorts in English for each category (most workout content is in English). TikTok and Instagram don't let other apps search them, so those buttons open the search in their own apps.

## Languages

- Every piece of text lives in `src/i18n/en.ts` and `src/i18n/fa.ts`. TypeScript reports any English text that has no Persian translation.
- The choice is saved on the phone. On first launch the app follows the iPhone's language.
- Data is stored the same way in both languages (dates as Gregorian, symptoms and exercises by their English names), so switching language never changes your history.
- The AI returns Persian food names when the app is in Persian. After updating, redeploy the function once: `npx supabase functions deploy analyze-meal`.

## Project structure

```
src/
  app/                    Screens (Expo Router: every file is a route)
    (tabs)/index.tsx      Diary
    (tabs)/cycle.tsx      Period tracker: predictions, calendar, stats
    (tabs)/workouts.tsx   Workouts: copied-link banner, today's total, the eight categories
    workout-category.tsx  A category's videos with daily checklists, then More like this
    add-workout.tsx       Add (link or screenshot) or edit a workout video
    (tabs)/progress.tsx   Weight, calories and steps charts
    (tabs)/me.tsx         Goals, saved foods, sign out
    add-food.tsx          Search, recent foods, and shortcuts to the options below
    scan-photo.tsx        Photo → AI estimate
    describe-meal.tsx     Text → AI estimate
    scan-barcode.tsx      Barcode → Open Food Facts lookup
    food-detail.tsx       Pick amount and meal, then log
    custom-food.tsx, quick-add.tsx, add-exercise.tsx
    cycle-day.tsx         Log flow, symptoms, mood and notes for a day
    onboarding.tsx, edit-goals.tsx, sign-in.tsx
  components/             UI pieces (ring, macro bars, charts, AI review list)
    icons.ts              Every icon's iPhone (SF Symbols) and Android (Material Symbols) name
    Dialogs.tsx           Text prompt and action menu (built-in on iPhone, drawn by Pulse on Android)
  i18n/                   English and Persian text, number and Solar Hijri date formatting
  lib/                    Supabase client, data access, nutrition math, Open Food Facts, AI call
supabase/
  migrations/0001_init.sql        Database tables + row level security
  migrations/0002_cycle_and_steps.sql  Steps and cycle tables
  migrations/0003_…, 0004_…       Meals, recipes, labels; profile photos
  migrations/0005_workouts.sql    Workout videos, covers bucket, ticks as exercise logs
  migrations/0006_ai_limits.sql   Daily limits on AI requests, per account and in total
  functions/_shared/usage.ts      Counts each AI request against those limits
  functions/analyze-meal/index.ts Edge function that calls Claude for meals, recipes and labels
  functions/workout-video/index.ts Reads TikTok/YouTube/Instagram links, AI move list, YouTube suggestions
```

## Useful commands

```bash
npm run typecheck     # TypeScript check
npm run lint          # ESLint
npx expo-doctor       # checks dependency versions
```

## Notes

- Calorie goals use the Mifflin–St Jeor formula with a minimum of 1,200 kcal (female) or 1,500 kcal (male), and weight-loss goals are capped at 0.75 kg a week. These are estimates, not medical advice.
- Open Food Facts limits searches to about 10 a minute per device, so the search waits until you stop typing.
- Food data © Open Food Facts contributors, available under the Open Database License.
- AI limits live in the single row of the `ai_limits` table (`per_user_per_day`, `total_per_day`). Change them in the Supabase Table Editor; days are counted in UTC.
- Free Supabase projects pause after a week with little activity. If Pulse stops loading, open the Supabase dashboard, select the project and click **Resume project**.

## Android notes

- Icons use Material Symbols on Android and SF Symbols on iPhone. Add new icons to `src/components/icons.ts`; TypeScript rejects any icon that isn't listed there.
- Reminders use an Android notification channel called "Reminders", which can be muted separately in the phone's settings. Android may deliver them a few minutes late to save battery.
- Expo Go on Android works for everything except steps (Health Connect needs the APK build).

## Ideas for next steps

- Share videos straight from TikTok's and Instagram's share menu (needs a standalone build with a share extension)
- Apple Health sync for steps and workouts (needs a development build, not Expo Go)
