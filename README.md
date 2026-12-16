<p align="center">
  <img src="docs/banner.png" alt="Pulse: snap your plate, paste a workout, track your day" width="100%">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Expo-SDK%2058-F8C8D8?style=for-the-badge&logo=expo&logoColor=5E2440&labelColor=FDE7EE" alt="Expo SDK 58">
  <img src="https://img.shields.io/badge/React%20Native-0.88-F8C8D8?style=for-the-badge&logo=react&logoColor=5E2440&labelColor=FDE7EE" alt="React Native 0.88">
  <img src="https://img.shields.io/badge/TypeScript-strict-F8C8D8?style=for-the-badge&logo=typescript&logoColor=5E2440&labelColor=FDE7EE" alt="TypeScript">
  <img src="https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-BFEBDD?style=for-the-badge&logo=supabase&logoColor=26876A&labelColor=E6F7F1" alt="Supabase">
  <img src="https://img.shields.io/badge/iPhone%20%26%20Android-one%20codebase-BFEBDD?style=for-the-badge&labelColor=E6F7F1" alt="iPhone and Android">
</p>

<h3 align="center">🩷 A gentle calorie and wellness tracker that also turns the workout videos you save into a daily checklist.</h3>

<br>

## 🎬 Watch the 55-second tour

<p align="center">
  <a href="https://github.com/jina-khazraei/pulse/raw/main/docs/pulse-demo.mp4">
    <img src="docs/video-preview.jpg" alt="Watch the Pulse demo video" width="80%">
  </a>
  <br>
  <sub>Click to play (with sound and captions)</sub>
</p>

<br>

## 💗 What makes Pulse different

Most calorie trackers stop at food. **Pulse also brings in the workouts you actually find**, on TikTok, YouTube Shorts and Instagram.

<table>
<tr>
<td width="38%" align="center">
  <img src="docs/workouts.gif" alt="Pasting a TikTok link into Pulse and ticking off the moves" width="260">
</td>
<td>

### Workouts from your feed

1. **Copy a video link** in TikTok, YouTube or Instagram.
2. **Open Pulse.** It notices the copied link and offers a **Paste** button.
3. **Pulse reads the caption** and lists every move with its sets and reps (or time). If the caption doesn't say, it suggests beginner-friendly numbers and marks them **guess**.
4. **It files the video** into one of eight categories: Posture, Slim legs & glutes, Slim arms, Slim waist & core, Cardio, Full body, Stretching, Gym.
5. **Tick moves off as you do them**, or tap **Did it all**. The calories go straight into your diary.

And there's more:

- 🖼️ The cover is saved, and tapping it opens the video in its own app
- 📸 Instagram won't share captions, so Pulse reads a **screenshot** instead
- 🔥 Calories use each move's MET value, its duration and **your weight**
- ✨ **More like this** suggests new YouTube Shorts for every category

</td>
</tr>
</table>

<br>

## 🌸 Everything else it does

| Feature | What it does |
|---|---|
| 📷 **Photo estimates** | Snap your plate. Pulse identifies each food and estimates grams, calories and macros. Change a portion and everything rescales. |
| ✍️ **Describe a meal** | Type it the way you'd tell a friend: *"two eggs fried in butter, a slice of lavash"*. |
| 🏷️ **Barcodes and labels** | Scan a barcode (Open Food Facts), or photograph a nutrition label in any language. |
| 🍲 **Recipes and saved meals** | Enter a recipe once and log portions. Save your usual breakfast and log it in one tap. |
| 📖 **Diary** | Calories left, protein, carbs and fat, meals, exercise and water on one screen. |
| 👟 **Automatic steps** | Counted in the background. Steps add calories to your budget **without double counting** walks you logged. |
| 🩸 **Cycle tracker** | Logged and predicted periods, fertile window and estimated ovulation, plus flow, symptoms, mood and notes. |
| 🔔 **Reminders** | Meals (skipped if already logged), water, period, fertile window and a weekly weigh-in. |
| 🌍 **English and فارسی** | Persian flips the whole app right-to-left, with Persian numbers, the Solar Hijri calendar and Persian food names. |
| 🌙 **Dark mode** | Automatic, Light or Dark. |

<br>

## 📱 Screens

<p align="center">
  <img src="docs/screens/photo.png" alt="Photo estimate" width="16%">
  <img src="docs/screens/diary.png" alt="Diary" width="16%">
  <img src="docs/screens/workouts.png" alt="Workouts" width="16%">
  <img src="docs/screens/cycle.png" alt="Cycle tracker" width="16%">
  <img src="docs/screens/persian.png" alt="Persian, right-to-left" width="16%">
  <img src="docs/screens/dark.png" alt="Dark mode with reminders" width="16%">
</p>
<p align="center"><sub>Photo estimate · Diary · Workouts · Cycle · فارسی · Dark mode</sub></p>
<p align="center"><sub>Demo screens with sample data.</sub></p>

<br>

## 🤖 Get it on Android

<p align="center">
  <a href="https://github.com/jina-khazraei/pulse/releases/latest">
    <img src="https://img.shields.io/badge/Download%20the%20APK-Latest%20release-F8C8D8?style=for-the-badge&logo=android&logoColor=5E2440&labelColor=FDE7EE" alt="Download the Android APK">
  </a>
</p>

1. Open the link above **on your Android phone** and download the `.apk` file.
2. Tap the file, allow **Install unknown apps** for your browser, then tap **Install**.
3. If Play Protect says it doesn't recognise the app, choose **More details → Install anyway**.

Needs Android 8 or newer. Steps come from **Health Connect**.

On **iPhone**, Pulse runs through the free Expo Go app. See the [setup guide](docs/SETUP.md).

<br>

## 🧁 How it's built

```
Phone (Expo · React Native · TypeScript)
   │
   ├─► Supabase Auth + Postgres      each user's rows protected by row-level security
   ├─► Supabase Storage              private profile photos and workout covers
   └─► Supabase Edge Functions
          ├─ analyze-meal            photos, descriptions, labels, recipes → structured JSON
          └─ workout-video           reads a video's caption → moves, sets, reps, category
```

- **The AI key never ships in the app.** Estimates run in Edge Functions, and only signed-in users can call them.
- **Daily AI limits.** Each account, and the app as a whole, gets a daily number of AI requests, enforced in Postgres so the bill stays predictable.
- **Structured output everywhere.** The AI always returns the same JSON shape, so the app can show it for review instead of trusting it blindly.
- **You stay in control.** Every estimate has a confidence dot and editable grams before anything is logged.
- **One codebase, two platforms.** SF Symbols on iPhone and Material Symbols on Android come from one typed icon map.
- **Truly bilingual.** Every string lives in `src/i18n`, and TypeScript flags any text that has no Persian translation.

| Layer | Tech |
|---|---|
| **App** | Expo SDK 58, React Native 0.88, React 19, Expo Router, TypeScript |
| **Backend** | Supabase (Postgres, Auth, Storage, Edge Functions, row-level security) |
| **AI** | Claude API with structured outputs |
| **Data** | Open Food Facts, Health Connect (Android), Core Motion (iPhone), YouTube Data API |

<br>

## 🚀 Run it yourself

```bash
git clone https://github.com/jina-khazraei/pulse.git
cd pulse
npm install
cp .env.example .env      # add your Supabase URL and publishable key
npx expo start            # scan the QR code with your phone
```

You'll need your own free Supabase project and an Anthropic API key.

- 📘 **[Setup guide](docs/SETUP.md)**: Supabase, the AI functions, Expo Go, and building the Android APK
- 🔍 **[How Pulse works](docs/HOW-IT-WORKS.md)**: estimates, step calories, cycle predictions, workouts, languages and project structure

<br>

## 🫶 A few honest notes

- Calorie and cycle numbers are **estimates, not medical advice**. Cycle predictions must not be used as birth control.
- AI estimates can be off, especially for portion size and hidden oil or sauce. That's why you review them first.
- Food data © Open Food Facts contributors, available under the Open Database License.

<p align="center"><br>Made with 🩷 by <a href="https://github.com/jina-khazraei">Jina</a></p>
