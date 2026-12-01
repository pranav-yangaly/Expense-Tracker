# Spendly — Personal Expense Tracker (PWA)

A fast, mobile-first expense tracker that installs on Android like a native app, works offline, and syncs across devices through your own **free** Firebase project. Each account (you, your partner, a family member) is fully private.

**Features**

- ⚡ Quick-Add sheet: big numeric keypad amount, one-tap category tiles, Today/Yesterday/date picker, optional note. Categories auto-suggest from what you type.
- 🎨 Light, dark and auto (system) themes.
- 💱 Any ISO 4217 currency per user, custom month start day (e.g. salary day 25).
- 🎯 Overall and per-category monthly budgets with green / amber / red progress and alerts at 80% and 100%.
- 📊 Analytics: KPI cards, category donut, daily bars, 6-month trend.
- 🔁 Recurring expenses (rent, subscriptions): created automatically on launch, safe across multiple devices (deterministic IDs).
- 🏦 Bank CSV import (HDFC, SBI, ICICI, Axis, Kotak and more): skips metadata rows, handles Debit/Credit or Amount + Dr/Cr columns, cleans UPI narrations into merchant names, auto-categorizes by keywords, prevents duplicates.
- ⬇️ CSV export of filtered or all expenses.
- 📴 Offline-first: Firestore persistent cache + Workbox service worker.

**Stack:** Vite · React · TypeScript · Tailwind CSS · Firebase Auth + Cloud Firestore · recharts · papaparse · lucide-react · vite-plugin-pwa · Vitest

---

## 1. Create your free Firebase project

1. Go to <https://console.firebase.google.com> → **Add project**. Google Analytics is optional (you can turn it off).
2. **Authentication** → **Get started** → **Sign-in method**:
   - Enable **Google** (pick a support email).
   - Enable **Email/Password**.
   - Under **Settings → Authorized domains**, `localhost` is already there. Add your deployed domain later (e.g. `spendly.vercel.app`).
3. **Firestore Database** → **Create database** → choose a region near you (e.g. `asia-south1` for India) → start in **production mode**.
4. **Deploy the security rules** from this repo, which give each user access to their own data only:
   - **Option A (Console):** Firestore → **Rules** tab → paste the contents of [`firestore.rules`](firestore.rules) → **Publish**.
   - **Option B (CLI):**
     ```bash
     npm install -g firebase-tools
     firebase login
     firebase use --add          # pick your project
     firebase deploy --only firestore:rules
     ```
5. **Project settings** (gear icon) → **General** → **Your apps** → add a **Web app** (`</>`). You don't need Firebase Hosting. Copy the `firebaseConfig` values.

> The free Spark plan covers personal use for 2–3 users with plenty of room (50k reads and 20k writes per day).

## 2. Run locally

Requires Node.js 20+.

```bash
npm install
cp .env.local.example .env.local     # on Windows: copy .env.local.example .env.local
```

Fill in `.env.local` with the values from step 1.5:

```
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

```bash
npm run dev        # http://localhost:5173 (also exposed on your LAN)
npm test           # run the unit tests
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build (service worker active)
```

**No Firebase yet?** If `.env.local` is missing, the app starts in **local mode**. Everything works, but data is saved only in that browser, with no sign-in and no sync. Export a CSV from Settings as a backup. Once you add the Firebase variables and restart `npm run dev`, the app switches to sign-in and cloud sync. Local-mode data is not copied over automatically.

### Test on Android Chrome

- **Same Wi-Fi:** `npm run dev` prints a `Network:` URL such as `http://192.168.1.20:5173`. Open it on your phone. Note that Google sign-in and installing as an app need HTTPS or `localhost`, so for those, use port forwarding:
- **USB (recommended):** enable USB debugging on the phone, connect it, open `chrome://inspect/#devices` on desktop Chrome → **Port forwarding** → `5173 → localhost:5173`. Then open `http://localhost:5173` on the phone.

## 3. Deploy free & install on Android

### Vercel

1. Push this folder to a GitHub repo.
2. <https://vercel.com/new> → import the repo. Vercel detects Vite (build: `npm run build`, output: `dist`).
3. Add the six `VITE_FIREBASE_*` variables under **Settings → Environment Variables**, then deploy.

### Cloudflare Pages

1. <https://dash.cloudflare.com> → **Workers & Pages** → **Create** → **Pages** → connect your repo.
2. Framework preset **Vite** · build command `npm run build` · output directory `dist`.
3. Add the `VITE_FIREBASE_*` variables (and `NODE_VERSION=20` if needed), then deploy.

### After deploying

- Firebase Console → **Authentication → Settings → Authorized domains** → add your new domain (e.g. `spendly.vercel.app` or `spendly.pages.dev`). Without this, Google sign-in fails.
- On Android, open the site in **Chrome** → ⋮ menu → **Add to Home screen** / **Install app**. It opens full-screen in portrait like a native app, and works offline. Long-press the icon for the **Add expense** shortcut.

## Using the app

- **Add an expense:** tap the purple **+** button, type the amount, tap a category, then **Save**. Type a title like "zomato" and the category is picked for you.
- **Edit or delete:** tap any expense. Deleting shows an **Undo** toast.
- **Budgets, currency, theme, categories:** in **Settings**.
- **Import a statement:** go to **Expenses → ⬆** (or **Settings → Import**) and choose your bank's CSV export. Review the preview: rows you've already imported are skipped automatically, and rows that match a manual expense on the same day for the same amount are flagged so you can choose **Skip** or **Import**. When you change a row's category, Spendly offers to remember that merchant for future imports.
- **Multiple people:** each person signs in with their own Google or email account. Data is stored under `/users/{uid}` and the security rules block access to anyone else's.

## Project structure

```
firestore.rules            Per-user isolation rules
scripts/generate-icons.mjs Dependency-free PWA icon generator (npm run icons)
src/firebase.ts            Firebase init with persistent multi-tab offline cache
src/hooks/useData.tsx      Realtime subscriptions, mutations, seeding, recurring processing, budget alerts
src/lib/                   Pure logic (each with *.test.ts)
  csv.ts                   Header detection, column mapping, row parsing
  dates.ts                 Date normalization, periods, recurring next-due math
  upi.ts                   Narration → merchant extraction, UTR extraction
  hash.ts                  Deterministic import hashes
  budget.ts                Budget thresholds
  categorize.ts            Keyword auto-categorization
src/components/            QuickAdd, ImportSheet, CategoryEditor, Sheet, Layout…
src/pages/                 Dashboard, Expenses, Analytics, Recurring, Settings, Auth
```

## Data model (`/users/{uid}/…`)

| Path | Fields |
|---|---|
| `settings/profile` | `currency`, `monthStartDay` (1–28), `theme`, `initialized` |
| `categories/{id}` | `name`, `icon`, `color`, `isDefault`, `keywords[]` |
| `expenses/{id}` | `amount`, `categoryId`, `title`, `date` (YYYY-MM-DD), `note`, `rawDescription?`, `source`, `importHash?`, `recurringRuleId?`, `createdAt`, `updatedAt` |
| `budgets/{categoryId}` | `categoryId` (`overall` or a category id), `monthlyLimit` |
| `recurringRules/{id}` | `title`, `amount`, `categoryId`, `frequency`, `nextDueDate`, `isActive`, `anchorDay` |

Recurring expenses use the document ID `${ruleId}_${dueDate}`, and imported rows use `csv_${importHash}`. Generating the same expense on two devices therefore writes the same document, so it never creates a duplicate.
