# FitApp Mobile

Native Android and iOS client built with Expo SDK 58, React Native 0.88 and Expo Router.

## Local development

1. Install Node.js 22.13 or newer.
2. Copy `.env.example` to `.env`.
3. Set the existing FitApp Supabase URL and public anon/publishable key. Never put a Supabase service-role key in a mobile app.
4. Run:

```bash
npm install
npx expo install --fix
npx expo start
```

## Implemented mobile features

- Persistent Supabase authentication and protected navigation.
- Dark charcoal / electric lime design system with native bottom tabs.
- Dashboard with daily calorie balance, profile macro goals and a shortcut to add a meal.
- Water logging in 250 or 500 ml increments. Undo removes the latest entry for the local day.
- Turkish food search through the existing FitApp food API, portion scaling and manual food entries.
- Workout templates, editable reps and weights, set completion and workout history.
- Cardio logging for walking, running, cycling, swimming, rowing and elliptical.
- Body measurement entry, history and private progress photo uploads.
- Habit tracking, sleep logging and daily energy / mood / soreness / stress check-ins.
- AI coach connected to the existing FitApp coach API.
- 30-day activity and nutrition report.
- Profile and sign out.

The existing Next.js app remains at the repository root. Both clients use the same Supabase project, user accounts and private progress-photo bucket.

## Verification

The mobile CI workflow runs Expo Doctor, Android and iOS JavaScript exports, and TypeScript checks on every mobile change.

## Android test APK

Every push that changes `mobile/**` starts the **Build FitApp Android APK** workflow. It generates an installable, debug-signed APK and stores it as the `fitapp-android-debug` workflow artifact for 14 days. You can also start it manually from GitHub Actions. Download the artifact ZIP, extract `app-debug.apk`, and install it on an Android device. Android may ask you to allow installation from the browser or file manager.

This APK is for device testing, not Google Play release. A production AAB and Play signing setup are a separate release step.

## Native builds

For cloud preview and production builds, install EAS CLI and sign in to an Expo account:

```bash
npm install --global eas-cli
eas login
eas build:configure
eas build --platform android --profile preview
eas build --platform ios --profile preview
```

The first EAS configuration step associates the app with an Expo project. iOS device distribution requires the appropriate Apple signing credentials. Configure the same `EXPO_PUBLIC_*` variables in the EAS project environment before production builds.
