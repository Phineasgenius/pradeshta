# Pradeshta

**Report · Track · Resolve** — A crowdsourced civic issue reporting and resolution PWA.

Citizens report civic issues (potholes, garbage, broken streetlights, etc.) with photos and GPS. Issues are auto-routed to the right government department. Officers update progress. Citizens verify fixes. Gamification with points and badges keeps the community engaged.

## Tech Stack

- **Frontend:** Next.js 15 (App Router) + TypeScript + Tailwind CSS v4
- **Backend:** Supabase (Postgres + PostGIS, Auth, Storage, Realtime)
- **Maps:** Leaflet + react-leaflet (CARTO tiles, dark/light mode)
- **PWA:** Manifest + Service Worker, Capacitor-friendly
- **Email:** Resend
- **AI:** Google Gemini vision (current 3.x models, self-healing model discovery) with Vercel AI Gateway fallback

## Prerequisites

- Node.js 18+
- npm / pnpm
- [Supabase](https://supabase.com) account (free tier works)
- [Resend](https://resend.com) account (for emails)

## Getting Started

### 1. Clone & Install

```bash
git clone https://github.com/YOUR_USERNAME/pradeshta.git
cd pradeshta
npm install
```

### 2. Supabase Setup

1. Create a new project at [supabase.com](https://supabase.com)

2. **Enable PostGIS extension:**
   - Go to **Database → Extensions**
   - Search for `postgis` → Enable it

3. **Run the migration:**
   - Go to **SQL Editor** in your Supabase dashboard
   - Copy and paste the contents of [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql)
   - Click **Run**

4. **Run the seed data:**
   - Copy and paste the contents of [`supabase/seed.sql`](supabase/seed.sql)
   - Click **Run**

5. **Set up Auth providers:**
   - Go to **Authentication → Providers**
   - **Google:** Add your Google OAuth Client ID and Secret ([Google Cloud Console](https://console.cloud.google.com/apis/credentials))
   - **Email (Magic Link):** Enabled by default
   - **Anonymous sign-ins:** Go to **Authentication → Settings** → Enable "Allow anonymous sign-ins"

6. **Create storage bucket:**
   - Go to **Storage → New Bucket**
   - Name: `issue-photos`
   - Public bucket: **Yes**
   - File size limit: **5MB**
   - Allowed MIME types: `image/*`

### 3. Environment Variables

```bash
cp .env.example .env.local
```

Fill in your values:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NEXT_PUBLIC_API_BASE=
GEMINI_API_KEY=your-gemini-api-key
RESEND_API_KEY=your-resend-api-key
SPEECH_API_KEY=your-speech-api-key
```

Find your Supabase keys at: **Project Settings → API**

### 4. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

### 5. Create Demo Officers

After two users sign up via the app, promote them in the **Supabase SQL Editor**:

```sql
-- Get department IDs
SELECT id, name FROM public.departments;

-- Promote to officer (replace <user_id> and <dept_id>)
UPDATE public.profiles
SET role = 'officer', department_id = '<dept_id>'
WHERE id = '<user_id>';

-- Promote to admin
UPDATE public.profiles
SET role = 'admin'
WHERE id = '<user_id>';
```

## Deploy to Vercel

### Push to GitHub

```bash
git init
git add .
git commit -m "feat: initial Pradeshta scaffold"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/pradeshta.git
git push -u origin main
```

### Deploy

1. Go to [vercel.com](https://vercel.com) → **Add New Project**
2. Import your GitHub repository
3. Framework: **Next.js** (auto-detected)
4. Add **Environment Variables** (same as `.env.local`):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_API_BASE` — leave empty
   - `VLM_API_KEY`
   - `RESEND_API_KEY`
   - `SPEECH_API_KEY`
5. Click **Deploy**

#### Vercel CLI Alternative

```bash
npm i -g vercel
vercel login
vercel --prod
```

### Post-Deploy: Update Supabase Auth

After deploying, update the redirect URLs in Supabase:
- Go to **Authentication → URL Configuration**
- Add your Vercel URL to **Redirect URLs**: `https://your-app.vercel.app/auth/callback`

## Project Structure

```
pradeshta/
├── .env.example
├── README.md
├── package.json, next.config.mjs, tailwind.config.ts, tsconfig.json
├── public/
│   ├── manifest.webmanifest
│   ├── sw.js
│   └── icons/
├── supabase/
│   ├── migrations/0001_init.sql      # tables, RLS, PostGIS, triggers, views, functions
│   └── seed.sql                      # demo departments, categories, SLAs
└── src/
    ├── middleware.ts                 # Supabase session refresh only
    ├── app/
    │   ├── layout.tsx               # root layout (Inter font, dark mode, SW registration)
    │   ├── globals.css
    │   ├── page.tsx                  # home: map + nearby feed
    │   ├── (auth)/login/page.tsx     # Google + email + guest login
    │   ├── (auth)/auth/callback/     # OAuth callback
    │   ├── (citizen)/report/         # report flow: camera → preview → submit
    │   ├── (citizen)/feed/           # public issue feed
    │   ├── (citizen)/issues/[id]/    # issue detail + vote + confirm
    │   ├── (citizen)/my-reports/     # user's own reports
    │   ├── (citizen)/profile/        # profile + badges
    │   ├── officer/                  # officer dashboard + issue management
    │   ├── admin/                    # admin dashboard + departments
    │   └── api/
    │       ├── quicksend/            # VLM image analysis
    │       ├── transcribe/           # voice → text
    │       ├── issues/               # CRUD + spam/duplicate/reopen checks
    │       ├── issues/[id]/vote/     # upvote/downvote
    │       ├── issues/[id]/confirm/  # citizen fix confirmation
    │       ├── issues/[id]/status/   # officer status update
    │       ├── sweep/                # trigger run_sweep()
    │       └── notify/               # email via Resend
    ├── components/
    │   ├── ui/                       # button, card, badge, modal, toast
    │   ├── layout/                   # navbar, bottom-nav, theme-toggle, language-switcher
    │   ├── map/                      # IssueMap (dynamic import), MapMarker, TileLayerSwitcher
    │   ├── report/                   # CameraCapture, VoiceInput, ReportPreview
    │   └── issues/                   # IssueCard, StatusTimeline, VoteButtons
    ├── lib/
    │   ├── supabase/                 # client.ts, server.ts, admin.ts
    │   ├── ai/                       # vlm.ts, prompts.ts
    │   ├── routing/department.ts     # ST_DWithin department routing
    │   ├── spam/limits.ts            # spam check (ST_DWithin)
    │   ├── lazy/sweep.ts             # throttled sweep + per-issue refresh
    │   ├── offline/queue.ts          # IndexedDB draft queue
    │   ├── i18n/                     # en, kn, hi, bn, pa JSON dictionaries
    │   ├── notifications/email.ts    # Resend email helpers
    │   ├── image/compress.ts         # client-side image compression
    │   ├── geo.ts                    # PostGIS ↔ LatLng helpers
    │   └── points.ts                # gamification points
    ├── hooks/                        # useGeolocation, useOnlineStatus, useTheme
    └── types/index.ts                # TypeScript interfaces
```

## Key Architecture Decisions

### No Cron Jobs — Lazy Evaluation

All time-sensitive logic runs lazily at read time:

- **Derived state** (overdue, priority score, verification expired) is computed via the `issues_ranked` SQL view using `now()`
- **Side effects** (SLA escalation emails, auto-close after verification window) run in `run_sweep()`, called after page loads and user actions
- **Throttled** to once per 60 seconds via atomic `UPDATE ... RETURNING` on `system_state`
- **Per-issue refresh** via `refresh_issue(id)` when an issue detail page opens
- **Idempotent** — columns like `escalated_at`, `notified_at` prevent duplicate actions

### Offline Support

- IndexedDB queue for draft reports (via `idb-keyval`)
- Syncs on `window.online` event and app load
- No dependency on Background Sync API
- Shows "queued" badge for pending drafts

### Capacitor-Ready

- All API calls use `process.env.NEXT_PUBLIC_API_BASE` prefix
- Empty on web; set to deployed Vercel URL for mobile app

### Auth

- Google OAuth + Email magic link + Anonymous sign-in for guests
- No phone OTP
- Role guards in layout server components, not middleware

## License

MIT


## AI Detection & Analysis

All AI runs server-side through `src/lib/ai/provider.ts`:

1. **Gemini API** (`GEMINI_API_KEY`) tries current models in order. If every model is retired (HTTP 404), it calls ListModels and switches to the newest available Flash model automatically.
2. **Vercel AI Gateway** fallback (no key needed on Vercel; set `AI_GATEWAY_API_KEY` elsewhere).

| Feature | Where | What it does |
|---|---|---|
| Photo triage | `POST /api/quicksend` | Validates the photo is a real civic issue, detects category (+ co-responsible category), severity 1-5, title, description in the user's language, hazards, affected groups, objects seen, suggested fix, SLA timeframe, image quality and privacy flags |
| Server re-analysis | `POST /api/issues` | Reports without a client analysis (offline sync, API) are analysed on save. The analysis is stored in `issues.ai_analysis`, and a second department is auto-notified when the AI detects one |
| Repair verification | `POST /api/issues/[id]/status` | When an officer uploads an after-photo, the AI compares it with the original photo (same place? fixed / partially fixed / not fixed) and stores it in `status_history.ai_verification`, shown on the public timeline |
| Voice notes | `POST /api/transcribe` | Multilingual speech-to-text for descriptions |
| Health check | `GET /api/ai/health` | Shows which provider/model is answering (no secrets) |

Database: run `supabase/migrations/0006_ai_analysis_and_security.sql` (adds AI columns and closes RLS holes).


## Complaint Management Features

| Outcome | How it works |
|---|---|
| **Duplicate detection** | On submit, `find_duplicate_candidates` returns open issues within 40 m in the same or a related category (same department). The AI compares the new photo with the candidates' photos. If it matches, the citizen sees the existing report and taps **Me too**, which raises its `report_count` and priority, upvotes it and follows it. Falls back to same-category-within-30 m when AI is unavailable |
| **Priority management** | `issues_ranked.priority_score` = severity + net votes + repeat reports + reopenings + overdue + expected timeframe + age; resolved issues score 0. `priority_band` P1-P4 (severity 5 is always P1). Officer queue sorts unresolved P1 first |
| **Status tracking & notifications** | Public timeline per issue. Every status change, official reply, repeat report and escalation goes to the reporter and followers through in-app notifications (bell + `/notifications`, live via Realtime), **web push** (VAPID, service worker) and email (real addresses only) |
| **Analytics report** | `/reports`: pending vs resolved by category and department, aging of pending complaints, pending by priority, longest-waiting list, 7/30/90/all-time ranges, CSV export (`/api/reports/export`) and print-to-PDF |
| **Transparent communication** | Public discussion thread on every issue. Officer/admin messages are marked **Official** with the department name and notify followers. Citizen messages email the department. All public, rate-limited |

Database: `supabase/migrations/0007_engagement_notifications_priority.sql`.
