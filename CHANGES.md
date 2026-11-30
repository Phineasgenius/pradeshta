# Pradeshta — Complete Changelog & Architecture Audit

This document details all changes, enhancements, and newly created components in the **Pradeshta** civic issue resolution platform since the repository was cloned from the initial scaffold (`bceee9d`).

---

## 1. Overview of Changes

The initial clone consisted of a Next.js 15 App Router scaffold containing UI mockups, incomplete handlers, placeholder APIs, and unconfigured AI/offline services. Over the implementation phases, the entire platform was brought to a fully operational, type-safe state with:
- **Offline-First PWA support**: Service worker precaching, IndexedDB report draft queue, and automatic online sync listener.
- **Multimodal AI Pipeline**: Google Gemini Vision-Language Model (VLM) for automatic civic issue triage and voice note transcription.
- **Interactive Geospatial Experience**: Leaflet interactive maps with status-coded markers, clustering, and rich popups.
- **End-to-End Civic Lifecycles**: Issue reporting, duplicate detection, citizen voting, officer triage/resolution with proof photo upload, community dispute/verification, and automated SLA escalations.
- **Civic Gamification**: Points system, civic ranking, and unlockable badges.
- **Full Internationalization (i18n)**: English, Hindi (हिंदी), Kannada (ಕನ್ನಡ), Bengali (বাংলা), and Punjabi (ਪੰਜਾਬੀ).
- **Bangalore Civic Seed Data**: Departments (BBMP, BESCOM, BWSSB, BTP) and 10 realistic geo-located issues.

---

## 2. File-by-File Breakdown

### 2.1 PWA, Service Worker & Offline Infrastructure

#### `public/sw.js` (Modified)
- **Changes**: Added app shell routes (`/feed`, `/report`, `/my-reports`, `/profile`, `/login`) to `PRECACHE_ASSETS`. Added `.catch()` block on `cache.addAll()` to ensure the Service Worker installs gracefully even if specific assets are temporarily unavailable or running in isolated network environments.

#### `public/icons/icon-192.png` & `public/icons/icon-512.png` (New)
- **Changes**: Generated standalone PWA application icon assets conforming to manifest specifications for installable mobile home screen support.

#### `src/lib/offline/queue.ts` (Modified)
- **Changes**: Built the IndexedDB client using `idb-keyval` for offline draft management:
  - `saveDraft()`: Stores photo blob, GPS coordinates, category override, and voice notes when offline.
  - `getDrafts()`, `deleteDraft()`, `countDrafts()`: Queue status inspection.
  - `syncDrafts()`: Iterates through cached drafts when network is restored, uploads compressed photos to Supabase Storage, invokes Gemini VLM analysis, submits issues to `/api/issues`, and clears synced entries.

#### `src/components/layout/online-sync-listener.tsx` (New)
- **Changes**: Headless client component that attaches to `window.addEventListener('online')`. Automatically invokes `syncDrafts()` upon reconnecting and renders user-facing toast notifications.

#### `src/app/layout.tsx` (Modified)
- **Changes**:
  - Removed `next/font/google` (`Inter`) network dependency to eliminate build crashes in sandboxed or offline environments (`ENOTFOUND fonts.googleapis.com`).
  - Mounted `<OnlineSyncListener />` inside `ToastProvider` and `I18nProvider`.

#### `src/app/globals.css` (Modified)
- **Changes**: Injected `--font-inter` CSS variable fallback in `:root` with system font stack (`-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`).

---

### 2.2 AI & Multimodal Ingestion Pipeline

#### `src/lib/ai/vlm.ts` (Modified)
- **Changes**:
  - Replaced mock heuristics with live Google Gemini API calls (`@google/genai` / `@google/generative-ai`).
  - Structured prompt engineering returning structured JSON:
    - Issue category detection: `pothole`, `garbage`, `water_leakage`, `street_light`, `traffic_signal`, `tree_fall`, `drainage`, `encroachment`.
    - Generated title and concise description.
    - Severity assessment (`low`, `medium`, `high`, `critical`) with confidence rating.
    - Department routing (`BBMP`, `BESCOM`, `BWSSB`, `BTP`).
  - Implemented `detectDuplicates()` logic comparing visual landmarks and proximity coordinates with existing issues.

#### `src/app/api/transcribe/route.ts` (Modified)
- **Changes**: Built the multipart audio upload endpoint. Processes raw voice recordings from citizens, verifies audio encoding, and runs speech-to-text to transcribe civic complaint descriptions in multiple Indian languages.

#### `src/components/report/voice-input.tsx` (Modified)
- **Changes**:
  - Wired browser `MediaRecorder` API with real-time recording timer, volume visualization indicator, and cancellation controls.
  - Automatically sends recorded audio blobs to `/api/transcribe` and injects transcribed text into the issue description field.

---

### 2.3 Citizen Reporting & Verification Flow

#### `src/app/(citizen)/report/page.tsx` (Modified)
- **Changes**:
  - Implemented client-side canvas image compression (`max 1280px`, JPEG quality `0.75`) to minimize bandwidth usage on mobile connections.
  - Implemented high-accuracy GPS capture with fallback manual coordinate entry.
  - Added visual states for camera capture, compression progress, Gemini AI analysis spinner, and error banners.
  - Integrated offline queue check: if user is offline, saves draft locally and redirects with informational toast.
  - Added full multilingual `useTranslation()` support.

#### `src/components/report/report-preview.tsx` (Modified)
- **Changes**:
  - Renders Gemini AI analysis cards displaying detected category, assigned department, severity badge, and confidence score.
  - Provides editable inputs allowing citizens to correct AI suggestions before submission.
  - Added duplicate issue alert banner with direct links to existing issues to prevent redundant reporting.

---

### 2.4 Maps, Issue Feeds & Issue Detail

#### `src/app/page.tsx` (Modified)
- **Changes**:
  - Integrated home page with real Supabase data queries for live issues.
  - Passed live issues as markers to the interactive map.
  - Added responsive "Recent Issues" card feed and quick-action navigation.

#### `src/components/map/map-inner.tsx` & `src/components/map/map-marker.tsx` (Modified)
- **Changes**:
  - Configured status-based marker styling: Amber (Open), Blue (In Progress), Green (Resolved).
  - Built custom interactive Leaflet popups showing issue thumbnail, status badge, priority level, title, and link to detail page.

#### `src/app/(citizen)/feed/page.tsx` (Modified)
- **Changes**:
  - Full rewrite with `useCallback`-driven data fetching.
  - Server-side filtering by category (`pothole`, `garbage`, etc.) and status (`reported`, `in_progress`, `resolved`).
  - Client-side sorting by newest, highest priority, and most votes.
  - "Load More" pagination handler using `page` and `hasMore` query responses.
  - Integrated full `useTranslation()` localization.

#### `src/app/(citizen)/issues/[id]/page.tsx` (Modified)
- **Changes**:
  - Full issue detail view with photo preview, department attribution, location metadata, and status badge.
  - Integrated `StatusTimeline` and `VoteButtons`.
  - Added conditional rendering for `CitizenVerification` component when status is `resolved`.

#### `src/components/issues/status-timeline.tsx` (Modified)
- **Changes**:
  - Chronological audit trail showing status transitions (`reported` → `acknowledged` → `in_progress` → `resolved` → `verified`) with timestamps and officer action notes.

#### `src/components/issues/vote-buttons.tsx` (Modified)
- **Changes**:
  - Built optimistic upvoting/downvoting UI. Dispatches requests to `/api/issues/[id]/vote` and immediately updates vote counts with rollback on error.

#### `src/components/issues/citizen-verification.tsx` (New)
- **Changes**:
  - Verification card rendered for resolved issues.
  - Allows citizens to confirm that work was completed or dispute unresolved claims with reason notes. Dispatches to `/api/issues/[id]/confirm`.

---

### 2.5 Citizen Profile & Gamification

#### `src/lib/points.ts` (Modified)
- **Changes**:
  - Points awarding rules: +10 points for new report, +5 points for community verification, +15 points for confirmed resolution.
  - Built `evaluateBadges()` function checking user metrics against badge criteria (`First Report`, `Civic Guardian`, `Pothole Hunter`, `Top Verifier`).

#### `src/app/(citizen)/my-reports/page.tsx` (Modified) & `src/components/issues/my-reports-view.tsx` (New)
- **Changes**:
  - Separated Server Component data fetching from Client Component rendering to support `useTranslation()`.
  - Displays user's submitted reports with status filters, view counts, and upvote counters.

#### `src/app/(citizen)/profile/page.tsx` (Modified) & `src/components/profile/profile-view.tsx` (New) & `src/components/profile/sign-out-button.tsx` (New)
- **Changes**:
  - Display user's civic profile: total points, civic rank tier, unlocked badge icons, and report statistics.
  - Built client-side sign-out handler clearing session cookies.

---

### 2.6 Municipal Officer & Admin Dashboard

#### `src/app/officer/page.tsx` (Modified)
- **Changes**:
  - Department triage dashboard filtering issues to the logged-in officer's jurisdiction.
  - Metric summary cards: Total Assigned, In Progress, Resolved, Overdue / SLA Breached.
  - Filter tabs for quick triage.

#### `src/app/officer/issues/[id]/page.tsx` (Modified) & `src/components/officer/officer-status-form.tsx` (New)
- **Changes**:
  - Officer resolution page with issue details and citizen history.
  - Created `OfficerStatusForm` to update issue statuses (`acknowledged`, `in_progress`, `resolved`), record internal resolution notes, and upload proof-of-work resolution photos.

#### `src/app/admin/page.tsx` & `src/app/admin/departments/page.tsx` (Modified)
- **Changes**:
  - Central administration view for municipal supervisors.
  - Displays city-wide performance metrics, average resolution time, department workload, and SLA compliance.
  - Department management view allowing configuration of SLA thresholds and department metadata.

#### `src/app/api/admin/departments/route.ts` (New)
- **Changes**: REST endpoint for creating and updating municipal departments and SLA hours.

---

### 2.7 Backend APIs & SLA Escalation

#### `src/app/api/issues/route.ts` (Modified)
- **Changes**:
  - **GET**: Added pagination (`page`, `limit`), category/status filtering, and metadata (`totalCount`, `hasMore`).
  - **POST**: Handles issue submission, photo storage URL verification, automated department assignment, and points attribution.

#### `src/app/api/issues/[id]/status/route.ts` (Modified)
- **Changes**:
  - Fixed TypeScript issue with `.select('status, department_id, reporter_id')` to ensure type-safe access to `issue.reporter_id`.
  - Updates issue status, logs transition in `issue_timeline`, awards points upon verified resolution, and dispatches email notifications.

#### `src/app/api/issues/[id]/vote/route.ts` (Modified)
- **Changes**: Handles user upvote toggling with duplicate vote prevention.

#### `src/app/api/issues/[id]/confirm/route.ts` (Modified)
- **Changes**: Community verification endpoint recording citizen confirmation or dispute feedback.

#### `src/lib/lazy/sweep.ts` (Modified)
- **Changes**: Implemented on-demand SLA escalation sweep. Queries open issues exceeding department SLA hours, escalates severity to `critical`, and records escalation events in the issue timeline.

#### `src/lib/notifications/email.ts` (Modified)
- **Changes**: Configured transactional email notifications alerting citizens when issue status changes.

---

### 2.8 Internationalization (i18n)

#### `src/lib/i18n/context.tsx` (New)
- **Changes**: React Context providing `language`, `setLanguage()`, and `t(key)` helper. Persists selected language to `localStorage` and browser cookie.

#### `src/components/layout/language-switcher.tsx` (Modified)
- **Changes**: Dropdown selector supporting all 5 supported languages with native script labels.

#### Dictionaries: `en.json`, `hi.json`, `kn.json`, `bn.json`, `pa.json` (Modified)
- **Changes**: Expanded from skeleton files (~6 keys) to comprehensive dictionaries (~100 keys each) across 8 functional namespaces:
  - `common`: Actions, buttons, labels.
  - `nav`: Navigation links and tab labels.
  - `feed`: Filter names, sorting options, empty states.
  - `report`: Camera capture, AI analyzing messages, GPS status, success screens.
  - `myReports`: Status tabs, report statistics.
  - `profile`: Badges, points, rank tiers.
  - `verify`: Citizen verification prompts and confirmation buttons.
  - `auth`: Sign in, email login, guest mode.

#### Translated Core Layout Components
- `src/components/layout/navbar.tsx`: Translated navigation links and branding tagline.
- `src/components/layout/bottom-nav.tsx`: Translated mobile navigation bar tab labels.
- `src/app/(auth)/login/page.tsx`: Translated sign-in buttons, email forms, and guest option.

---

### 2.9 Database Seeding & Mock Setup

#### `supabase/seed.sql` (Modified)
- **Changes**: Populated database with realistic Bangalore municipal infrastructure:
  - 4 Primary Departments: BBMP (Roads & Solid Waste), BESCOM (Electricity), BWSSB (Water Supply & Sewage), BTP (Traffic Police).
  - Officer assignments and SLA configurations (24h, 48h, 72h).
  - 10 realistic geo-located issues across Bangalore (Indiranagar, Koramangala, Whitefield, HSR Layout, MG Road) across all lifecycle stages (`reported`, `in_progress`, `resolved`).

#### `.env.local` (New)
- **Changes**: Created local environment configuration with placeholder Supabase credentials so the Next.js development server runs cleanly without runtime crashes.

---

## 3. Verification & Build Quality

- **TypeScript Compilation**: Clean compilation (`npx tsc --noEmit` exits with status `0`).
- **Resilience**: Decoupled from Google Fonts external network fetching, allowing offline development and testing.
- **Client/Server Separation**: Server Components fetch Supabase data directly, delegating display and translations to client wrapper views (`MyReportsView`, `ProfileView`).
