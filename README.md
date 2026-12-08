# FIFA MACE — Football Match Prediction Platform

**Live Website:** https://fifa-mace.web.app

<img width="1866" height="983" alt="image" src="https://github.com/user-attachments/assets/754572ca-6b8a-4140-a52e-4cf2d0cf1996" />


A full-stack, mobile-first Progressive Web App (PWA) for FIFA World Cup match predictions, live tournament stats, interactive knockout brackets, leaderboards, and push notifications—built with Vanilla JavaScript, Tailwind CSS, and Firebase.

---

## Table of Contents

1. [Tech Stack](#tech-stack)
2. [Core Components & Features](#core-components--features)
3. [Architecture Overview](#architecture-overview)
4. [Firestore Data Model & Scoring](#firestore-data-model--scoring)
5. [Folder & File Guide](#folder--file-guide)
6. [Getting Started & Configuration](#getting-started--configuration)
7. [Build, Test & Deployment](#build-test--deployment)

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Vanilla HTML5, ES Modules JavaScript, Tailwind CSS (`^3.4.19`), Custom CSS |
| **UI & Visualization Libraries** | Google Fonts (`Inter`, `Major Mono Display`), `jsVectorMap` (world map), `@panzoom/panzoom` (knockout bracket zoom/pan), `html2canvas` (shareable stat cards), `Flatpickr` (admin date/time picker) |
| **Build & Bundling** | Node.js, Tailwind CLI, `build.js` (`cheerio ^1.2.0`, `fs-extra ^11.3.5`, `javascript-obfuscator ^5.4.3`), `jimp ^1.6.1` |
| **Backend (Serverless)** | Firebase Cloud Functions v2 (`firebase-functions ^7.0.0`, `firebase-admin ^13.6.0`, Node.js `24`) |
| **Database & Storage** | Cloud Firestore (`asia-south2`), Firebase Storage (avatar uploads) |
| **Auth & Security** | Firebase Authentication (Email/Password + Google OAuth), Firebase App Check (`ReCaptchaEnterpriseProvider`), Firestore & Storage Security Rules |
| **Notifications & PWA** | Firebase Cloud Messaging (FCM Web Push) + Service Worker (`public/firebase-messaging-sw.js`), Web App Manifest (`public/manifest.json`) |
| **External APIs & Analytics** | `football-data.org` v4 API (fixtures, standings, scorers), Google Analytics Data API (`@google-analytics/data ^6.1.0`), Google Analytics 4 (`gtag.js`), Google News RSS, Google AdSense / Adsterra |
| **Testing** | Jest (`^30.4.2`), `firebase-functions-test` (`^3.4.1`) |

---

## Core Components & Features

### 1. Public Landing & Interactive Widgets (`public/index.html`)
- **Landing View (`#view-landing`):** Hero overview, interactive **Knockout Bracket** (pan/zoom via Panzoom), **Live Match Hub** preview, **World Player Distribution Map** (`jsVectorMap` fed by GA4 `gaStatsProxy`), **FIFA World Cup News** feed (`newsProxy`), rules/scoring breakdown, and community links.
- **PWA Support:** Installable standalone app with offline caching and background push notifications via `public/firebase-messaging-sw.js` and `public/manifest.json`.

### 2. User Dashboard (`#view-dashboard`)
<img width="1861" height="972" alt="image" src="https://github.com/user-attachments/assets/78b88032-dd98-4236-b88f-bfbab30a9460" />

- **Matches Tab (`#tab-matches`):** Predict match winners (`A`, `B`, or `Draw`), exact scores, penalty shootouts (for knockout draws), and ranked 1st/2nd/3rd Man of the Match (MotM) picks. Includes countdown timers and poll lock enforcement.
- **Live Hub Tab (`#tab-livehub`):** Real-time upcoming/finished fixtures, group standings, and top scorers synced from `liveStats/WC`.
- **Leaderboard Tab (`#tab-leaderboard`):** Paginated global & departmental rankings, search, Weekly Champions banner (`liveStats/weeklyChampions`), user stats inspection modal, and exportable PNG stat cards (`html2canvas`).
- **Feedback Tab (`#tab-feedback`):** Bug reports and feature suggestions stored in Firestore.
- **Donater / Premium Tab (`#tab-premium` & `public/premium.html`):**
  - Extended `+1 hour` grace period to submit predictions after regular close time.
  - One-time prediction edit (`usedOneTimeEdit`) enforced in `firestore.rules`.
  - Custom profile card gradients/badges, avatar image uploads to Firebase Storage, and FCM push notification opt-in.
  - Dedicated supporter/donation page (`public/premium.html`) with UPI link and QR support.

### 3. Authentication & Profile Management (`#modal-auth`, `#modal-profile`)
- Email/Password and Google Sign-In (`signInWithPopup`).
- Profile setup (display name, department, semester/year), CSV personal data export, and full account deletion (`deleteUserAccount` Cloud Function).

### 4. Admin Console (`#view-admin`)
<img width="1862" height="980" alt="image" src="https://github.com/user-attachments/assets/93e175a6-96f8-4864-8758-215ec7c39c7d" />

- Create, publish, revert, delete, and resolve polls (including knockout stage outcome `FT`/`AET`/`PEN`, penalty scores, and MotM winner).
- Manage announcements, review/delete user feedback, inspect/edit/delete participant predictions, toggle Donater status, review donations, trigger score recalculation (`adminRecalcScores`), and reset data (`adminResetData`).
- Configure automated push notification templates (`new_poll`, `closing_poll`, `grace_period`) and schedule/send custom FCM broadcasts.

---

## Architecture Overview

```
Browser (PWA)
  ├── Static Hosting (dist/ built from public/ via `npm run build`)
  │     ├── index.html          (Main SPA, obfuscated <script type="module">)
  │     ├── premium.html        (Donater supporter page, obfuscated script)
  │     ├── legal.html          (Privacy policy & terms)
  │     ├── 404.html            (Custom 404 page)
  │     └── firebase-messaging-sw.js (FCM background push + PWA cache)
  │
  ├── Firebase Client SDK (Auth, App Check, Firestore, Storage, FCM, Functions)
  │
  └── Hosting Rewrites (firebase.json) -> Cloud Functions v2 (functions/index.js)
        ├── /api/football  -> footballDataProxy (football-data.org v4)
        ├── /api/ga-stats  -> gaStatsProxy (GA4 Data API, 1h CDN cache)
        └── /api/news      -> newsProxy (Google News RSS)
```

### Cloud Functions (`functions/index.js`)
| Export | Trigger | Purpose |
| :--- | :--- | :--- |
| `footballDataProxy` | HTTPS Request | Proxies requests to `api.football-data.org/v4/matches` using `FOOTBALL_DATA_API_KEY`. |
| `gaStatsProxy` | HTTPS Request | Queries GA4 (`GA_PROPERTY_ID`) for 30-day users by country; caches for 1 hour. |
| `newsProxy` | HTTPS Request | Fetches Google News RSS for FIFA World Cup 2026 XML feed. |
| `syncFootballDataWC` | Schedule (`every 10 minutes`) | Syncs WC matches, standings, and scorers into `liveStats/WC`. |
| `onPollUpdate` | Firestore (`onDocumentUpdated`) | Awards/reverts user points via `calculatePoints()` on poll resolve/unresolve, updates `userProfiles`, and triggers `recalcWeeklyChampions()`. |
| `onPollDelete` | Firestore (`onDocumentDeleted`) | Cleans up orphaned predictions and deducts user stats/points when a poll is deleted. |
| `onPollPublished` | Firestore (`onDocumentWritten`) | Sends FCM push notification when a poll transitions to `published`. |
| `notifyClosingPolls` | Schedule (`every 15 minutes`) | Sends FCM reminders before poll `closeTime` based on admin automation settings. |
| `notifyGracePeriodPolls` | Schedule (`every 15 minutes`) | Sends FCM reminders during the post-close Donater grace window. |
| `onCustomNotificationCreated` | Firestore (`onDocumentCreated`) | Sends immediate admin custom notifications (skips scheduled ones). |
| `processScheduledNotifications` | Schedule (`every 15 minutes`) | Dispatches due scheduled custom notifications. |
| `adminRecalcScores` | HTTPS Callable | Admin-only full deduplication & score recalculation across all polls/users. |
| `adminResetData` | HTTPS Callable | Admin-only selective reset (`userHistory`, `trivia`, `predictions`, `all`). |
| `deleteUserAccount` | HTTPS Callable | Deletes Firebase Auth account, profile, predictions, and quiz responses. |

---

## Firestore Data Model & Scoring

### Collections
- `liveStats/WC` — Publicly readable tournament fixtures, standings, and top scorers.
- `liveStats/weeklyChampions` — Top users with perfect predictions over the trailing 7 days.
- `artifacts/{appId}/public/data/` *(where `{appId}` is `fifa-predictions-app` in prod or `fifa-predictions-staging` in staging)*:
  - `userProfiles/{uid}` — Display info, `score`, `isAdmin`, `isPremium`, `pushEnabled`, `fcmToken`, stats (`correctPredictions`, `perfectPredictions`, `resolvedPredictions`, `lockedPredictions`). Protected by `firestore.rules` so users cannot self-grant `score`, `isAdmin`, or `isPremium`.
  - `polls/{pollId}` — Match metadata (`teamA`, `teamB`, `closeTime`, `status`, `isKnockout`, `result`, `finalScoreA`, `finalScoreB`, `penScoreA`, `penScoreB`, `motmTeam`, `motmJersey`).
  - `predictions/{predictionId}` — User picks (`userId`, `pollId`, `selection`, `scoreA`, `scoreB`, `penScoreA`, `penScoreB`, `motm1..3Team/Jersey`, `usedOneTimeEdit`, `pointsAwarded`).
  - `announcements/{id}`, `feedbacks/{id}`, `donations/{id}`, `settings/{id}`, `notificationAutomations/{id}`, `customNotifications/{id}`, `quizzes/{id}`, `quizResponses/{id}`.

### Scoring Rules (`functions/utils/pointsCalculator.js`)
- **Standard Match:** `+1` for correct outcome (`A`, `B`, or `Draw`), `+3` bonus for exact scoreline (4 pts max before MotM).
- **Knockout Match:** `+2` for correct winner, `+4` bonus for exact FT+ET scoreline, plus `+3` per exact penalty score (`penScoreA`, `penScoreB`) when FT+ET is a draw.
- **Man of the Match (MotM) Bonus:**
  - Group/Standard: `+8` (1st choice), `+6` (2nd choice), `+4` (3rd choice)
  - Knockout: `+10` (1st choice), `+8` (2nd choice), `+6` (3rd choice)

---

## Folder & File Guide

### Root Configuration & Build Files
| File | Purpose |
| :--- | :--- |
| `package.json` / `package-lock.json` | Root dependencies (`cheerio`, `fs-extra`, `javascript-obfuscator`, `jimp`, `tailwindcss`) and npm scripts (`test`, `build`, `build:css`, `env:staging`, `env:prod`). |
| `firebase.json` | Firebase Hosting (`dist/`), Firestore rules/indexes, Storage rules, Functions codebase, and API rewrites. |
| `.firebaserc` | Default Firebase project alias (set to `YOUR_FIREBASE_PROJECT_ID` placeholder). |
| `firestore.rules` | Firestore security rules enforcing ownership, poll deadlines, Donater grace/one-time edits, and admin isolation. |
| `firestore.indexes.json` | Composite Firestore index on `polls` (`status ASC`, `closeTime ASC`). |
| `storage.rules` | Firebase Storage rules for `/avatars/{userId}` (public read, owner-only image upload `< 2 MB`). |
| `cors.json` | GCS/Storage CORS policy allowing `GET`, `HEAD`, `OPTIONS`. |
| `tailwind.config.js` | Tailwind content globs (`./public/**/*.{html,js}`). |
| `build.js` | Build pipeline: clears `dist/`, copies `public/` to `dist/`, and obfuscates inline `<script type="module">` logic in HTML files using `javascript-obfuscator`. |
| `switch_env.js` | Switches `public/index.html`, `public/premium.html`, and `functions/manage_user_polls.js` between `prod` (`fifa-predictions-app`) and `staging` (`fifa-predictions-staging`). |
| `.gitignore` | Ignores `node_modules/`, `.firebase/`, `.env`, `dist/`, `scratch/`, and local/private files (`functions/obfuscated.html`, `functions/unobfuscated.html`, `native-stats.html`, `public/qr.jpeg`). |
| `DESIGN.md` | Visual design system tokens (Raycast-inspired dark palette, typography, spacing, and card/button specs). |
| `doc.md` | Reference setup guide for web push SDK integration. |
| `skills-lock.json` | Lockfile for `.agents/skills` definitions. |

### `public/` — Frontend Source & Assets
*(Edited directly; compiled into gitignored `dist/` via `npm run build`)*
| File / Folder | Purpose |
| :--- | :--- |
| `public/index.html` | Primary single-page application (landing, bracket, dashboard, live hub, leaderboard, admin console, auth/profile modals, client Firebase logic). |
| `public/premium.html` | Donater / supporter page with perk showcase, form submission (`donations` collection), and UPI/QR payment UI. |
| `public/legal.html` | Privacy Policy & Terms of Service page. |
| `public/404.html` | Custom 404 error page. |
| `public/firebase-messaging-sw.js` | Service worker handling background FCM push notifications and minimal PWA offline caching (`fifa-mace-v3`). |
| `public/manifest.json` | PWA web app manifest (icons, theme color, standalone display). |
| `public/input.css` / `public/output.css` | Tailwind input directives and compiled minified stylesheet. |
| `public/promo-d.html` / `public/promo-m.html` | Desktop (`728x90`) and mobile (`320x50`) ad iframe wrappers. |
| `public/ads/ad-banner.js` | Lightweight ad-load probe script (`window.__adsLoaded = true`) for adblock detection. |
| `public/googlecbada1c51626dd50.html` | Google Search Console site verification file. |
| `public/*.svg`, `*.png`, `*.jpg`, `background.mp4` | Brand logos (`fifa.svg`, `aria.svg`, `soccer.svg`), sponsor/partner logos, OG social banners, PWA icons, and hero background video. |
| `public/AppIcons/` | Generated iOS (`Assets.xcassets`) and Android (`mipmap-*`) app icon sets referenced by `manifest.json`. |

### `functions/` — Cloud Functions, Admin Utilities & Tests
| File / Folder | Purpose |
| :--- | :--- |
| `functions/index.js` | Main Cloud Functions entry point (API proxies, scheduled syncs, Firestore triggers, notifications, admin callables). |
| `functions/utils/pointsCalculator.js` | Pure scoring engine shared by `onPollUpdate`, `adminRecalcScores`, and `recalc.js`. |
| `functions/tests/pointsCalculator.test.js` | Jest unit tests covering standard, knockout, penalty draw, MotM, and zero-point cases. |
| `functions/tests/index.test.js` | Jest integration smoke tests verifying `functions/index.js` exports with mocked `firebase-admin`. |
| `functions/jest.config.js` | Jest configuration (`node` environment, `**/tests/**/*.test.js`). |
| `functions/package.json` | Backend dependencies (`@google-analytics/data`, `firebase-admin`, `firebase-functions`, `jest`, `firebase-functions-test`). |
| `functions/.env.example` | Template for `functions/.env` (`FOOTBALL_DATA_API_KEY`, `GA_PROPERTY_ID`). |
| `functions/.gitignore` | Functions-level gitignore rules. |
| `functions/manage_user_polls.js` | Interactive Admin CLI (`node manage_user_polls.js`) to inspect, add, edit, or delete a user's predictions and MotM picks. |
| `functions/clone_env.js` | Interactive CLI to clone `polls`, `predictions`, and `userProfiles` between `appId` prefixes in Firestore. |
| `functions/recalc.js` | Standalone Admin script to deduplicate predictions and recalculate all user scores locally via Admin SDK. |
| `functions/cleanup_dupes.js` | Standalone Admin script to remove duplicate `pollId_userId` predictions (keeping latest). |
| `functions/check_polls.js` / `functions/check_preds.js` / `functions/fix_poll.js` | Diagnostic/fix scripts for inspecting resolved polls/predictions and toggling poll resolution. |
| `functions/test_recalc.js` / `functions/test_sync.js` / `functions/run.js` | Manual CLI scripts for testing weekly champions calculation and `football-data.org` sync to `liveStats/WC`. |
| `functions/scrape_now.js` / `functions/upload_mock.js` / `functions/native_stats_dump.json` | Puppeteer scraper for `native-stats.org` and mock JSON uploader to `liveStats/WC`. |
| `functions/debug_user.js` / `functions/debug_user_stats.js` / `functions/dump_all.js` | Admin inspection scripts to audit individual user scores, stats, and database dumps. |
| `functions/get_top_performers.js` / `functions/get_consistent_performers.js` | Admin reporting scripts ranking top-scoring and highest-hit-rate users. |

### Root Maintenance, Patch & Test Scripts
*(One-off migration, DOM/image processing, and Puppeteer check utilities used during development)*
- **Build/Asset Helpers:** `fix-icon.js` (generates maskable 512px icon via `jimp`), `resize.ps1`, `fix_banner.ps1`, `check.ps1` (OG image resizing/checks).
- **One-Off HTML/Ad Patch Scripts:** `add_map_ad.js`, `cache_buster.js`, `check.js`, `fix.js`, `fix_ads.js`, `fix_banner.js`, `fix_cors.js`, `fix_errors.js`, `fix_landing_banners.js`, `fix_wrappers.js`, `merge_sw.js`, `patch_ads.js`, `patch_sandbox.js`, `remove_ad_loader.js`, `remove_cors.js`, `remove_iframes.js`, `replace_ads.js`, `update_flags.js`, `update_mobile_ad_size.js`.
- **Debug/Verification Scripts:** `scratch.mjs`, `scratch_test.js`, `test.js` (OneSignal test payload), `test_dom.js` / `test_errors.js` (Puppeteer console/DOM checks), `temp_bracket.txt`.

### Ignored Local Directories (Not Tracked in Git)
- `dist/` — Built & obfuscated static hosting output generated by `npm run build`.
- `functions/.env` — Local environment secrets (`FOOTBALL_DATA_API_KEY`, `GA_PROPERTY_ID`).
- `node_modules/` & `functions/node_modules/` — Installed npm packages.
- `scratch/` — Historical patch scripts and local diffs.

---

## Getting Started & Configuration

> **Note:** All API keys, Firebase project IDs, and personal identifiers have been redacted in this public repository. Follow the inline `// Setup:` comments and steps below before running or deploying.

### 1. Prerequisites
- **Node.js 24** (matches `functions/package.json` engine) & npm
- **Firebase CLI** (`npx -y firebase-tools@latest`)
- A **Firebase Project** with Authentication (Email/Password + Google), Cloud Firestore (`asia-south2` or your preferred region), Firebase Storage, App Check (reCAPTCHA Enterprise), and Cloud Messaging enabled.

### 2. Install Dependencies
```powershell
npm install
npm install --prefix functions
```

### 3. Configure Firebase & Client Placeholders
1. **Firebase Project Alias:** Update `.firebaserc` (or run `npx firebase-tools use <your-project-id>`) replacing `YOUR_FIREBASE_PROJECT_ID`.
2. **Client Firebase & Services Config:** Search for `YOUR_` placeholders (marked with `// Setup:` comments) in:
   - `public/index.html` (`firebaseConfig`, `YOUR_RECAPTCHA_ENTERPRISE_SITE_KEY`, `YOUR_FCM_VAPID_PUBLIC_KEY`, `YOUR_GA_MEASUREMENT_ID`, optional AdSense IDs)
   - `public/premium.html` (`firebaseConfig`, `YOUR_RECAPTCHA_ENTERPRISE_SITE_KEY`, `UPI_ID`, and add your QR image at `public/qr.jpeg`)
   - `public/firebase-messaging-sw.js` (`firebase.initializeApp({...})`)
   - `public/promo-d.html` & `public/promo-m.html` (optional Adsterra zone keys)
3. **Backend Environment Variables:**
   Copy `functions/.env.example` to `functions/.env` and fill in your credentials:
   ```env
   FOOTBALL_DATA_API_KEY=your_football_data_org_api_key
   GA_PROPERTY_ID=your_ga4_numeric_property_id
   ```
   *(For `gaStatsProxy`, grant the Cloud Functions service account **Viewer** access to your GA4 property.)*

---

## Build, Test & Deployment

### Run Unit & Integration Tests
```powershell
npm test
```

### Build Frontend (`public/` -> `dist/`)
Compiles Tailwind CSS (`public/output.css`), copies `public/` to `dist/`, and obfuscates inline `<script type="module">` blocks:
```powershell
npm run build
```

### Switch Between Staging & Production App IDs
```powershell
# Staging (optionally set STAGING_TEST_EMAIL, STAGING_TEST_PASSWORD, FIREBASE_APPCHECK_DEBUG_TOKEN env vars)
npm run env:staging

# Production
npm run env:prod
```

### Deploy to Firebase
```powershell
# 1. Test on a Firebase Hosting preview channel first
npm run env:staging
npm run build
npx -y firebase-tools hosting:channel:deploy preview_name

# 2. Deploy to production (Hosting, Functions, Firestore & Storage rules)
npm run env:prod
npm run build
npx -y firebase-tools deploy --only hosting,functions,firestore:rules,storage
```

### Running Local Admin CLI Scripts
Authenticate with Application Default Credentials (`gcloud auth application-default login` or set `GOOGLE_APPLICATION_CREDENTIALS`), then run from `functions/`:
```powershell
node manage_user_polls.js   # Interactive poll attendance & MotM manager
node recalc.js              # Deduplicate predictions & recalculate all scores
node clone_env.js           # Clone data between prod & staging appId prefixes
```
