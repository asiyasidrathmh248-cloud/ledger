# LedgerNote — Personal Task Manager & Expense Tracker

A minimal, mobile-first Progressive Web App (PWA) for private single-user task tracking and company expense management. Built with **React + TypeScript + Vite**, **Vanilla CSS**, and **Supabase** (Auth, Postgres with RLS, and private Storage).

## Features

- **Tasks (Digital Notepad Checklist)**
  - Zero predefined tasks — every task is created by you.
  - Fast entry: type in `"What do you need to do?"` and press **Enter** or **Add**.
  - Optional due date and priority (Low / Medium / High).
  - Separate collapsible **Completed** section with manual **Clear completed**.
  - Search + **All / Pending / Completed** filters.
  - Persistent in Supabase with optimistic toggle feedback.

- **Expense Tracker**
  - Quick expense entry (`₹` INR): amount, category, description/note, date, payment method (`UPI`, `Cash`, `Card`, `Bank Transfer`, `Other`), and optional receipt attachment (image or PDF).
  - Real-time dashboard calculations: Today, This Week, This Month, Overall Total, Transaction Count.
  - Search, category filter, date range filter, and sort newest/oldest.
  - Editable categories (10 initial categories seeded once per new user; deleting a category preserves existing transaction history).
  - Private receipt storage via Supabase Storage signed URLs.

- **Reports & Exports**
  - Date range presets (This Month, Last Month, Last 30 Days, This Year, All Time, Custom).
  - Daily and monthly spending trend bar chart.
  - Category-wise donut chart and percentage breakdown.
  - Monthly expense summary table.
  - Export to **CSV** (UTF-8 BOM) and **Excel (`.xlsx`)** with a Category Summary sheet.

- **Mobile-First PWA**
  - Optimized for Android phones with bottom navigation, safe-area support, and large touch targets.
  - Installable to the home screen directly from Chrome / Settings.

## Quick Setup (Supabase)

1. **Create a Supabase project** at [supabase.com](https://supabase.com).
2. **Run the schema SQL**:
   - Open your Supabase Dashboard → **SQL Editor** → **New query**.
   - Paste the contents of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
   - This creates:
     - `tasks`, `expense_categories`, `expenses`, and `user_settings` tables
     - Proper foreign keys & snapshot trigger (`ON DELETE SET NULL` preserves transaction history when a category is deleted)
     - Row Level Security policies restricting every row to `auth.uid() = user_id`
     - Private `receipts` storage bucket + folder-scoped RLS policies
     - Onboarding trigger that creates default `user_settings` and 10 initial expense categories (and **never** creates predefined tasks)
3. **Configure credentials** (either method works):
   - **Recommended**: Copy `.env.example` to `.env.local` and set:
     ```env
     VITE_SUPABASE_URL=https://your-project-id.supabase.co
     VITE_SUPABASE_ANON_KEY=your-anon-public-key
     ```
   - **Or in-app**: Launch the app and paste your Project URL and Anon Key on the setup screen.
4. **Lock down to your private account** (recommended):
   - Sign up with your email and password inside the app first.
   - Then in Supabase Dashboard → **Authentication** → **Providers** → **Email**, turn off **Allow new users to sign up**.

## Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```

## Installing on Android

Deploy the built `dist/` folder over HTTPS (e.g. Vercel, Netlify, Cloudflare Pages), open the URL in **Chrome for Android**, and tap **Settings → Install** (or browser menu → **Add to Home screen / Install app**).
