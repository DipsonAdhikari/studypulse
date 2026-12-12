<div align="center">

<img src="docs/icon.png" alt="Routinely app icon" width="110" />

# Routinely

**A daily life tracker for Android.** Habits, screen time, water, sleep, jogs and self-care routines, all on one screen.

[![Download APK](https://img.shields.io/badge/Download-APK-8B5CF6?style=for-the-badge&logo=android&logoColor=white)](https://github.com/DipsonAdhikari/Routinely-Daily-Life-Tracker/releases/latest)

![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white)
![React Native](https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-3ECF8E?logo=supabase&logoColor=white)
![Kotlin](https://img.shields.io/badge/Kotlin-native%20module-7F52FF?logo=kotlin&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)

</div>

<p align="center">
  <img src="docs/screenshots/today.png" alt="Today screen: daily thought, hydration and screen time" width="24%" />
  <img src="docs/screenshots/today-care.png" alt="Today screen: jog, sleep and self-care routines" width="24%" />
  <img src="docs/screenshots/insights.png" alt="Insights: screen time and trends" width="24%" />
  <img src="docs/screenshots/me.png" alt="Me tab: profile, themes and settings" width="24%" />
</p>

## Features

| | |
|---|---|
| ☀️ **Today** | A daily thought, then hydration, screen time, jog, sleep and self-care cards. Everything for the day takes one tap. |
| ✅ **Habits** | Build good habits or quit bad ones. Includes streaks, badges, a monthly history calendar, reminders and a to-do list. |
| 🧴 **Self-care routines** | Covers things that come back every few days, like a shower, trimming nails, cleaning your room or a haircut. Pick an icon and a repeat (daily, weekly, monthly or every *N* days), and Routinely shows what's due or overdue. |
| 📱 **Screen time** | Reads real app usage from Android and compares it with yesterday and your weekly average. You can set per-app limits, and a background check notifies you when you go over. |
| 💧 **Hydration** | Log a glass or bottle in one tap. You choose the size and the daily goal. |
| 🏃 **Jog & 😴 sleep** | Tap Start/Stop. Only the start and end times are saved, so nothing runs in the background. Jogs also record steps from the phone's step counter. |
| ⏱️ **Focus** | A Pomodoro timer with short and long breaks, optionally linked to a habit. |
| 📊 **Insights** | Daily completion chart, streaks, badges and screen-time trends. Tap the screen-time card for the 7-day view. |
| 🏠 **Widgets** | Resizable Android home-screen widgets. One shows screen time with a donut chart; the other shows today's habits, water and streak. |
| 🎨 **Themes** | Light and dark mode with 9 solid colors and 5 gradients. Add a profile photo in the Me tab. |
| 👆 **Swipe tabs** | Swipe left or right anywhere on a page to move between Today, Habits, Focus, Insights and Me. |

<p align="center">
  <img src="docs/screenshots/habits.png" alt="Habits tab" width="24%" />
  <img src="docs/screenshots/focus.png" alt="Focus timer" width="24%" />
</p>

## Download

Get the latest APK from **[Releases](https://github.com/DipsonAdhikari/Routinely-Daily-Life-Tracker/releases/latest)** and install it on your Android phone. You may need to allow installs from your browser or file manager.

To use screen time, open the Screen time page and allow **usage access** when the app asks. Usage data is read on your phone.

> Routinely is built for Android. Screen time, step counting and widgets use Android-only APIs, so iOS is not supported.

## Tech stack

- **App:** [Expo](https://expo.dev) SDK 58, React Native 0.88, React 19, TypeScript and Expo Router (file-based navigation)
- **Backend:** [Supabase](https://supabase.com), with Postgres, email/password auth and row-level security so each user only sees their own data
- **Native code:** a local Expo module in Kotlin (`modules/usage-stats`) for app usage stats, the step counter and the home-screen widgets
- **Other:** `expo-notifications` for reminders, `expo-background-task` for the screen-time check, `react-native-svg` and `expo-linear-gradient` for charts and gradients, and Reanimated for animation

## Run it yourself

### 1. Prerequisites

- Node.js 20+
- Android Studio, with the Android SDK and an emulator or a phone with USB debugging
- A free [Supabase](https://supabase.com) project

### 2. Install

```bash
git clone https://github.com/DipsonAdhikari/Routinely-Daily-Life-Tracker.git
cd Routinely-Daily-Life-Tracker
npm install
```

### 3. Connect Supabase

Copy the example env file and fill in your project's URL and anon key (Supabase → Project Settings → API):

```bash
cp .env.example .env
```

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

Then open the **SQL editor** in Supabase and run the files in [`supabase/`](supabase) in this order:

1. `profiles.sql`
2. `planner.sql`
3. `base.sql`
4. `habits.sql`
5. `habits-v2.sql`
6. `routinely-v3.sql`
7. `routinely-v4.sql`

### 4. Run on Android

The app includes native Kotlin code, so it needs a development build. **Expo Go won't work.**

```bash
npx expo run:android
```

To build a release APK:

```bash
npx expo prebuild -p android
cd android
./gradlew assembleRelease
# → android/app/build/outputs/apk/release/app-release.apk
```

## Project structure

```
app/                  Screens (Expo Router): tabs, habit detail, sleep, runs, screen time, care, to-dos
components/           Cards, sheets, dock and shared UI (components/ui)
contexts/             Auth, preferences, habits, water and care state
lib/                  Supabase queries, streak logic, reminders, screen-time reports
modules/usage-stats/  Kotlin Expo module: usage stats, step counter, home-screen widgets
supabase/             SQL for tables and row-level security
```

## Privacy

- Each account's data lives in its own Supabase rows, protected by row-level security.
- Your profile photo stays on your phone and is never uploaded.
- App usage is read on the device. Only the daily per-app minutes are saved to your account, for history and trends.

## Author

Designed and built by **Dipson Adhikari**

[![Website](https://img.shields.io/badge/Website-dipson.com.np-8B5CF6?style=flat-square&logo=googlechrome&logoColor=white)](https://dipson.com.np)
[![GitHub](https://img.shields.io/badge/GitHub-DipsonAdhikari-181717?style=flat-square&logo=github)](https://github.com/DipsonAdhikari)

## License

[MIT](LICENSE). You're free to use, change and share this code with credit.
