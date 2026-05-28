# Offline TB DSS Mobile App

This Expo/React Native application implements the project guideline: an offline-enabled Decision Support System for early tuberculosis detection in Nigerian primary healthcare settings.

## Guideline Alignment

- **Offline-enabled DSS:** SQLite stores screenings locally and the app runs without continuous internet access.
- **Structured symptom capture:** the screening form captures age, sex, cough duration, core symptoms, risk factors, and notes.
- **Rule-based diagnostic logic:** the embedded risk engine classifies low, moderate, and high TB risk using symptom patterns, red flags, and exposure risks.
- **Real-time evaluation:** users receive immediate guidance, urgency, recommended checks, and reasons for the risk class.
- **Local data security:** patient code and notes are encrypted locally.
- **Synchronization:** pending records are automatically pushed to the Node server, which supports SQLite fallback or MongoDB Atlas.
- **Evaluation:** the Reports screen computes accuracy, sensitivity, and specificity from embedded validation cases.
- **Usability:** a welcome screen, responsive layout, follow-up queue, and case workflow support PHC users.

## Implemented Features

- Welcome/onboarding screen.
- New screening and live triage preview.
- Result explanation with red flags and recommended checks.
- Case workflow: screened, referred, testing, confirmed, treatment started, closed.
- Follow-up queue based on urgency and due dates.
- History search/filtering.
- Reports dashboard with high-risk rate, weekly trends, follow-up counts, and model metrics.
- CSV export.
- Automatic foreground sync after record changes plus background sync using `expo-background-task`.
- Playwright e2e test for create, edit, report, history, and archive flows.

## Run

```bash
npm install
npm run web
```

Automatic sync defaults to `http://localhost:4000`. For a hosted or LAN server, set:

```bash
EXPO_PUBLIC_SYNC_SERVER_URL=https://your-server.example.com
```

## Verify

```bash
npx tsc --noEmit
npm run test:e2e
npx expo install --check
```
