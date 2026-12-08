# FitApp Mobile

Native Android and iOS client built with Expo SDK 58, React Native 0.88 and Expo Router.

## Local development

1. Install Node.js 22.13 or newer.
2. Copy `.env.example` to `.env`.
3. Set the existing FitApp Supabase URL and public anon/publishable key. Keep service-role keys out of the mobile app.
4. Run:

```bash
npm install
npx expo install --fix
npx expo start
```

## Current functionality

- Persistent Supabase authentication and protected navigation.
- Dark charcoal / electric lime interface.
- Dashboard with daily calories, macros and water logging.
- Turkish food search through the existing FitApp food API, portion scaling and manual food entries.
- Workout templates, editable reps/weights, set completion and session history.
- Cardio logging for walking, running, cycling, swimming, rowing and elliptical.
- Body measurement entry and history.
- Profile and sign out.

The existing Next.js app remains at the repository root. Both clients use the same Supabase project and accounts.

## Native builds

Install EAS CLI and sign in to an Expo account:

```bash
npm install --global eas-cli
eas login
eas build:configure
eas build --platform android --profile preview
eas build --platform ios --profile preview
```

The first EAS configuration step associates the app with an Expo project. iOS device distribution requires the appropriate Apple signing credentials. Configure the same `EXPO_PUBLIC_*` variables in the EAS project environment before production builds.
