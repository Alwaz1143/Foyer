# Foyer

**Your personal, glassmorphic browser startpage — combining live widgets, unified web & AI search, dynamic Unsplash wallpapers, and a section-filtered shortcut workspace synced across devices.**

> **Web App:** Next.js 15 · React 19 · TypeScript · Firebase  
> **Companion Extension:** WXT (Chrome MV3) · React 19 · Firebase

[Showcase](#product-showcase) · [Features](#features) · [Tech Stack](#tech-stack) · [Architecture](#architecture) · [Local Setup](#local-setup) · [Extension Setup](#extension-setup) · [Deployment](#deployment)

<p align="center">
  <img src="docs/images/landing.png" alt="Foyer dashboard startpage showing clock, calendar, unified search bar, weather forecast, and top headlines over an Unsplash wallpaper" width="100%" />
</p>

---

## Product Showcase

### Clean, Widget-Driven Startpage
Open every new tab to an uncluttered workspace framed over curated Unsplash photography:
- **Live Clock & Calendar** — Animated digital clock and interactive monthly calendar.
- **Unified Search & AI Mode** — Switch seamlessly across **9 engines** (Google, YouTube, Perplexity, ChatGPT, Claude, Gemini, X, Reddit, Wikipedia) with per-engine local history, `/` quick-focus shortcut, and a one-click **Google AI Mode (`⋆`)** toggle.
- **Local Weather & Headlines** — Real-time weather conditions, 6-day forecast with location detection, and expandable Top Headlines news feed.

---

### Section-Filtered Shortcut Workspace
<p align="center">
  <img src="docs/images/bookmarks.png" alt="Foyer shortcut grid with left section filter sidebar and 3-column horizontal shortcut cards" width="100%" />
</p>

Organize dozens of bookmarks without visual clutter:
- **Left Section Sidebar** — Jump between **All** (with total shortcut count) and individual categories in place; collapses into a scrollable tab strip on mobile and tablet screens.
- **Compact Horizontal Cards** — Multi-column glassmorphic cards with a 5-tier automatic favicon fallback chain (`Google → Clearbit → DuckDuckGo → Favicon Kit → origin → initial letter`).
- **Full Drag & Drop** — Reorder shortcuts inside a section, drag cards onto sidebar categories to move them across sections even while filtered, or drag-reorder sections directly.
- **Bulk Import & Portability** — Import Netscape HTML browser bookmarks with 300+ domain auto-classification, review uncertain matches in a pending queue, or export/import your full layout as JSON.

---

### Curated Wallpapers & Unsplash Collection Sync
<p align="center">
  <img src="docs/images/wallpaper-picker.png" alt="Foyer Wallpaper Picker modal showing My Favorites and Explore tabs" width="100%" />
</p>

Pick the exact backdrop for your workspace or let Foyer rotate it automatically:
- **Wallpaper Picker** — Browse **My Favorites** or **Explore** curated Unsplash collections and search directly inside Foyer.
- **Like & Collect** — Connect your Unsplash account via OAuth 2.0 to save liked wallpapers straight into your personal `"Foyer"` Unsplash collection.

<p align="center">
  <img src="docs/images/connect-unsplash.png" alt="Like this photo popover with Connect Unsplash and Open in Unsplash actions" width="320" />
</p>

---

### Tailored Settings & Instant Access
<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/settings.png" alt="Foyer Settings modal with Unsplash wallpaper keywords and widget toggle switches" width="100%" />
      <p align="center"><strong>Foyer Settings</strong> — Customize comma-separated Unsplash wallpaper rotation keywords and toggle Clock, Calendar, Weather, News, and Search Bar visibility independently.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/login.png" alt="Foyer sign-in and account creation screen with Google sign-in, email/password, and guest mode" width="100%" />
      <p align="center"><strong>Cloud Sync or Guest Mode</strong> — Sign in with Google or Email/Password to sync everything across devices, or click <em>Continue as Guest</em> to use Foyer locally without an account.</p>
    </td>
  </tr>
</table>

---

## Features

### Web App

- **Cloud Sync & Guest Mode** — Firebase Authentication (Email/Password, Google Sign-In, password reset) with Cloud Firestore sync, plus zero-signup Guest Mode persisted locally.
- **Two-Pane Shortcut Grid** — Sticky left section filter sidebar (`All` + per-section counts) paired with frosted-glass category panels, horizontal shortcut cards, and automatic `Show N more` collapse in `All` view when a section exceeds 12 items.
- **Smart Drag & Drop** — Reorder shortcuts within/across sections, drop shortcuts directly onto sidebar categories, and drag-reorder sections from headers or the sidebar.
- **Unified Search (9 Engines)** — Google, YouTube, Perplexity, ChatGPT, Claude, Gemini, X, Reddit, and Wikipedia with per-engine local search history and `/` keyboard focus.
- **Google AI Mode** — Toggle the sparkle icon (`⋆`) inside the search bar to open searches in Google AI Mode (`&udm=50`), persisted across reloads.
- **Dashboard Widgets** — Live Clock, interactive Calendar, Weather + 6-day forecast (with geolocation), and expandable Top Headlines News — each toggleable from Settings.
- **Dynamic Wallpapers & Picker** — Automatic Unsplash keyword rotation, interactive **Wallpaper Picker** modal (`My Favorites` & `Explore`), and Unsplash OAuth 2.0 collection integration.
- **Floating Mini Media Player** — Liquid-glass playback pill that appears automatically when audio or video is playing/paused in another browser tab (powered by the companion extension).
- **Bookmark Import & Review Queue** — Upload browser-exported HTML bookmarks; Foyer classifies 300+ domains across 12 default categories with folder/keyword fallbacks and queues lower-confidence matches under **Manage Uncategorized Apps**.
- **Auto-Detect on Add & Quick Actions** — Blurring the URL field in **Add New Site** predicts the best category; desktop right-click and mobile long-press open Edit/Delete menus.
- **JSON Export / Import** — Back up or restore your entire categories and shortcuts setup anytime.

### Companion Browser Extension

- **Add Current Page** — Save the active tab directly to a chosen section (or create a new section) from the extension popup.
- **Auto-Classify & Duplicate Detection** — Uses the same tiered domain/folder/keyword classifier as the web app and flags pages already saved in Foyer.
- **Native ★ Bookmark Sync** — Bookmarking any page in Chrome/Brave wakes the service worker, classifies the URL, and adds high-confidence matches to Firestore (or queues uncertain ones for review with an extension badge counter).
- **Bulk Import & Cross-Device Sync** — Sync all existing browser bookmarks in one click and stay updated across devices.
- **Media Playback Bridge** — Relays active media session metadata & controls (Spotify, YouTube, and browser tabs) to the Foyer dashboard mini player.
- **Offline Queue** — Bookmarks saved before signing in are queued locally and flushed automatically upon authentication.

---

## Tech Stack

| Layer | Stack |
|-------|-------|
| **Framework** | Next.js 15 (App Router), React 19 |
| **Language** | TypeScript (strict mode) |
| **Auth & DB** | Firebase v10 — Authentication (Email/Password + Google), Cloud Firestore |
| **Icons** | Font Awesome 6, `@lobehub/icons`, custom SVG icons for search & AI engines |
| **Styling** | Modular CSS (glassmorphism, CSS custom properties, keyframe animations, responsive breakpoints) |
| **Extension Build** | WXT 0.19 (Chrome MV3, Vite under the hood) |
| **Wallpapers** | Unsplash API + OAuth 2.0 token exchange via Next.js API route (server-side secret) |
| **Deployment** | Vercel (static + serverless API route) |

---

## Architecture

```text
foyer/
├── docs/
│   └── images/                       Product showcase screenshots for README
├── src/
│   ├── app/                          Web app pages + API routes
│   │   ├── page.tsx                  Main dashboard (widgets, modals, action bar, shortcut grid)
│   │   ├── layout.tsx                Root layout (Font Awesome, context providers)
│   │   ├── login/page.tsx            Sign-in / sign-up / guest auth screen
│   │   ├── unsplash-callback/        Unsplash OAuth redirect handler
│   │   ├── not-found.tsx             404 page
│   │   └── api/unsplash-exchange/    Server-side OAuth token exchange
│   ├── components/
│   │   ├── AuthGuard.tsx             Auth state guard + avatar/account menu
│   │   ├── ClockWidget.tsx           Live animated digital clock
│   │   ├── CalendarWidget.tsx        Interactive monthly calendar
│   │   ├── WeatherWidget.tsx         Current conditions + 6-day forecast
│   │   ├── NewsWidget.tsx            Expandable top headlines feed
│   │   ├── MediaPlayer.tsx           Floating mini media player pill
│   │   ├── WallpaperPicker.tsx       Curated Unsplash favorites & collections browser
│   │   ├── SectionSidebar.tsx        Left section filter sidebar + DnD drop targets
│   │   ├── CategorySection.tsx       Frosted section card + collapse toggle
│   │   ├── ShortcutCard.tsx          Horizontal shortcut card + favicon fallback + context menu
│   │   ├── ShortcutGrid.tsx          Two-pane grid container with delegated DnD
│   │   └── ErrorBoundary.tsx         React error boundary
│   ├── contexts/
│   │   ├── AuthContext.tsx           Firebase auth state (onAuthStateChanged)
│   │   └── CategoriesContext.tsx     CRUD with localStorage → Firestore sync
│   ├── hooks/
│   │   ├── useSearch.ts              Unified search widget, history, AI mode toggle
│   │   ├── useFirestoreSync.ts       Debounced Firestore write + dedup pass
│   │   ├── useUnsplash.ts            OAuth flow, connection state, photo liking
│   │   ├── useWallpaper.ts           Keyword rotation, wallpaper application
│   │   ├── useWallpaperPicker.ts     Favorites & Unsplash collection queries
│   │   ├── useWidgetSettings.ts      Per-widget visibility persistence
│   │   ├── useClock.ts / useCalendar.ts / useLocation.ts / useWeather.ts / useNews.ts
│   │   ├── useMediaPlayer.ts         Extension media event bridge
│   │   └── usePendingBookmarks.ts    Pending bookmark review state
│   ├── lib/
│   │   ├── firebase.ts               Firebase SDK init (singleton)
│   │   ├── types.ts                  Shared TypeScript interfaces
│   │   ├── constants.ts              Search engine definitions, Unsplash config
│   │   ├── defaults.ts               Default sections & starter shortcuts
│   │   ├── utils.ts                  getRootDomain, generateSiteId, etc.
│   │   ├── storage.ts                foyerKey() helper for user-scoped localStorage
│   │   ├── toast.ts                  Toast notification system
│   │   ├── normalizeUrl.ts           URL normalization for deduplication
│   │   ├── domainMap.ts              300+ domain → category mappings
│   │   ├── classifySite.ts           Tiered classifier: domain → folder → keyword → none
│   │   ├── bookmarkParser.ts         Netscape HTML bookmark parser
│   │   └── pendingBookmarks.ts       Firestore pending bookmark helpers
│   └── styles/css/
│       ├── variables.css             CSS custom properties + wallpaper-active tokens
│       ├── base.css                  Body, container, typography
│       ├── wallpaper.css             Wallpaper system, user menu, picker modal
│       ├── widgets.css               Widgets area, search bar, clock/calendar/weather/news
│       ├── categories.css            Two-pane layout, sidebar, section cards
│       ├── shortcuts.css             Horizontal shortcut pills, icons, context menu
│       ├── buttons.css               Action bar, section/data/modal buttons
│       ├── modals.css                Settings, Add/Edit, Import, Review modals
│       ├── media-player.css          Liquid-glass floating media pill
│       ├── animations.css            Keyframe animations (fadeIn, shimmer, etc.)
│       ├── responsive.css            Breakpoints at 1099px, 768px, 480px
│       ├── accessibility.css         Focus-visible styles
│       └── auth.css                  Login/signup page styling
│
├── extension/
│   ├── wxt.config.ts                 Chrome MV3 config (bookmarks, storage, tabs)
│   ├── tsconfig.json                 Extension TypeScript config
│   ├── package.json                  React 19, Firebase 10, WXT 0.19
│   ├── entrypoints/
│   │   ├── background.ts             Service worker (bookmark sync, Firestore, media bridge)
│   │   ├── content.ts                Web app <-> extension bridge
│   │   ├── spotify.content.ts        Spotify Web playback detection
│   │   ├── youtube.content.ts        YouTube playback detection
│   │   └── popup/                    Extension popup UI (App.tsx, index.html, styles.css)
│   ├── lib/                          Firebase, auth, Firestore, media controller helpers
│   ├── shared/                       Classifier, domainMap, normalizeUrl, types, utils
│   ├── public/icons/                 Source SVG + generated 16/48/128 PNG icons
│   └── scripts/generate-icons.mjs    Sharp-based PNG icon generator
│
├── .env.example                      Environment template
├── next.config.ts                    Next.js config
└── tsconfig.json                     Strict TypeScript, @/ path alias
```

---

## Database Schema (Firestore)

```text
users/{userId}
  ├── email: string
  ├── displayName: string
  ├── photoURL: string
  ├── settings: { wallpaperEnabled, selectedSearchEngine, lastWallpaperKeyword, googleAiMode, bookmarkImportPromptShown }
  ├── unsplash: { accessToken, username, foyerCollectionId }
  └── pending_bookmarks/{pendingId}

users/{userId}/categories/{categoryId}
  ├── name: string
  ├── icon: string
  └── orderIndex: number

users/{userId}/categories/{categoryId}/websites/{websiteId}
  ├── name: string
  ├── url: string
  ├── domain: string
  ├── customIcon: string
  └── orderIndex: number
```

---

## Local Setup

### 1. Clone & Install

```bash
git clone https://github.com/yourusername/foyer.git
cd foyer
npm install
```

### 2. Firebase Configuration

1. Go to the [Firebase Console](https://console.firebase.google.com) and create a project (Spark Plan).
2. Enable **Authentication** → Sign-in method → **Email/Password** + **Google**.
3. Enable **Firestore Database** in production mode and deploy user-scoped security rules (`firestore.rules`).
4. Create a `.env.local` file with your Firebase Web App config:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=...
```

### 3. Unsplash Configuration (Optional — for Wallpapers)

1. Create an app in the [Unsplash Developer Portal](https://unsplash.com/developers) with `public`, `write_likes`, and `write_collections` scopes.
2. Add to `.env.local`:

```env
NEXT_PUBLIC_UNSPLASH_ACCESS_KEY=...
UNSPLASH_CLIENT_SECRET=...
```

3. Add these redirect URIs to your Unsplash app:
   - `http://localhost:3000/unsplash-callback`
   - `http://127.0.0.1:3000/unsplash-callback`
   - `https://yourdomain.com/unsplash-callback`

### 4. Run Web App

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Extension Setup

### 1. Build

```bash
npm run ext:build
```

Output goes to `extension/.output/chrome-mv3/`.

### 2. Load in Browser

**Brave / Chrome:**
1. Open `brave://extensions` (or `chrome://extensions`)
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked**
4. Select `extension/.output/chrome-mv3/`

### 3. Sign In

The extension uses Email/Password auth tied to the same Firebase project.

**If you already have a Google account:**
1. Open the Foyer web app
2. Go to Firebase Console → Authentication → find your user → ⋮ → **Reset password**
3. Check your email and set a password
4. Open the extension → enter email + password → **Sign In**

**New user:**
1. Open the extension → click **Create account**
2. Enter email + password → done

### 4. First Sync

Click the sync button (`↻`) in the extension popup to import existing browser bookmarks. After that, every ★ bookmark you create is automatically classified and synced to Foyer in real time.

---

## Using Bookmark Import (Web App)

1. Export your bookmarks as HTML from your browser:
   - **Chrome / Brave:** `chrome://bookmarks` → ⋮ → Export bookmarks
   - **Firefox:** Library → Bookmarks → Import and Backup → Export Bookmarks to HTML
2. In Foyer, click **Bookmarks** in the action bar and upload the HTML file
3. Review the preview table showing each bookmark's title, folder, detected category, and confidence level
4. Choose import options (skip duplicates, auto-create unmatched sections, or stage lower-confidence bookmarks for review)
5. Click **Import**

The domain → category map covers 300+ domains across 12 categories (Social Media, Productivity, AI, Development, Design, Entertainment, News, Sports, Games, Shopping, Education, Finance).

---

## Google AI Mode (Search)

1. Ensure Google is selected in the search engine dropdown
2. Click the **sparkle icon (`⋆`)** inside the right side of the search input so it highlights
3. Submit your query — searches open in Google AI Mode (`google.com/search?q=...&udm=50`)
4. Toggle state is persisted to `localStorage` across sessions

---

## Extension Distribution (No Store)

To package a shareable zip without publishing to the Chrome Web Store:

```bash
cd extension
npx wxt zip
# Creates: extension/.output/foyer-extension-1.0.0-chrome.zip
```

Recipients unzip the file, enable **Developer mode** at `brave://extensions` or `chrome://extensions`, click **Load unpacked**, and sign in with their Foyer account.

---

## Scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Start web app dev server |
| `npm run build` | Production build (web) |
| `npm run start` | Start production server |
| `npm run lint` | Run Next.js lint |
| `npm run typecheck` | TypeScript type check |
| `npm run ext:dev` | Start WXT extension dev server with HMR |
| `npm run ext:build` | Build extension for production |
| `npm run ext:icons` | Regenerate PNG icons from source SVG |

---

## Deployment

### Web App

Deploy to Vercel:

```bash
npx vercel --prod
```

Set all environment variables from `.env.local` in the Vercel dashboard (`UNSPLASH_CLIENT_SECRET` should be marked as sensitive).

### Extension

No hosting deployment needed — load unpacked from `extension/.output/chrome-mv3/` or distribute the zip archive built via `npx wxt zip`.
