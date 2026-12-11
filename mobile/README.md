# PGPilot Mobile (Expo)

React Native + Expo Router app for PGPilot owners/wardens and tenants.

## Setup
```bash
cd mobile
cp .env.example .env   # fill anon key
npm install
npx expo start
```

## Demo logins
- Owner: `+919999900001` / `demo1234`
- Warden: `+919999900002` / `demo1234`
- Tenant: `+919876543210` / `demo1234`

## Build (EAS)
```bash
npm install -g eas-cli
eas build -p android --profile preview
eas build -p ios --profile production
```
