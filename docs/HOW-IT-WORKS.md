# How Pulse works

The details behind the estimates, steps, cycle predictions, workouts and languages.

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
- **Sharing straight from the share menu**: in the iPhone build from TestFlight (setup step 9) or a new Android APK, tap **Share** in TikTok, YouTube or Instagram and pick **Pulse**. Pulse opens Add workout with the link filled in. Expo Go can't have a share extension, so there you copy the link instead.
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
  migrations/0006_ai_limits.sql   Daily limits on AI requests, per account and overall
  functions/_shared/usage.ts      Counts each AI request against the daily limits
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

## Android notes

- Icons use Material Symbols on Android and SF Symbols on iPhone. Add new icons to `src/components/icons.ts`; TypeScript rejects any icon that isn't listed there.
- Reminders use an Android notification channel called "Reminders", which can be muted separately in the phone's settings. Android may deliver them a few minutes late to save battery.
- Expo Go on Android works for everything except steps (Health Connect needs the APK build).

## Ideas for next steps

- Apple Health sync for steps and workouts (needs a development build, not Expo Go)
