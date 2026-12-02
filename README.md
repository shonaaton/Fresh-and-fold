# Fresh & Fold Laundry — Business Portal

An internal admin portal for running a laundry business: orders, customers, price list,
inventory, payments, expenses, staff payroll and business analytics.

**Stack:** Next.js 15 (App Router, server actions) · TypeScript · Prisma · Postgres (Neon) · Tailwind CSS 4

## Features

| Area | What it does |
| --- | --- |
| **Dashboard** | Today's orders, in-process / ready / due / overdue counts, today's & month's collection, profit, unpaid balances, 6-month chart, top services, low stock |
| **Orders** | Create orders from the price list (or custom items), discount, tax, express flag, due date, advance payment. Track status Received → Processing → Ready → Delivered, record part/full payments (Cash / UPI / Card / Bank), printable receipt |
| **Customers** | Profiles, search, order history, lifetime spend, balance due |
| **Services & Prices** | Editable price list (per piece / kg / pair / set) |
| **Inventory** | Stock levels, reorder alerts, stock in/out log; purchases can be booked as an expense automatically |
| **Payments** | All payments by month & method, total outstanding |
| **Expenses** | Monthly expenses by category |
| **Staff & Payroll** | Team list, monthly payroll generation, bonus/deductions, mark paid |
| **Reports** | Monthly billed / collected / expenses / salaries / net profit over any range, revenue by service, top customers, CSV export |
| **Settings** | Business details (shown on receipts), currency, tax %, portal logins, password change |

### Logins & roles
- **Admin** — full access.
- **Staff** — front-desk access only: dashboard (operational numbers), orders, customers, price list, inventory. No payments, expenses, payroll, reports or settings.

Admins create logins under **Settings → Portal logins**.

## Getting started

Requires Node.js 20+.

```bash
npm install
cp .env.example .env          # fill in Neon URLs + AUTH_SECRET (see Hosting below)
npm run setup                 # creates the database + admin login + price list
npm run dev                   # http://localhost:3000
```

Sign in with the `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` from `.env`
(default `admin@freshandfold.local` / `ChangeMe@123`) and **change the password immediately**
under Settings.

Optional: `npm run db:demo` fills the database with ~6 months of sample customers, orders,
expenses and payroll so you can explore the dashboard. Don't run it on the real database.

## Hosting on Vercel

The app uses **Postgres on [Neon](https://neon.tech)** (free tier) because Vercel runs it as
serverless functions, which can't keep a local database file. No config file is needed:
Vercel detects Next.js automatically.

1. **Neon:** create a project, open **Connect**, copy the *pooled* string into `DATABASE_URL`
   and the *direct* one (toggle "Connection pooling" off) into `DIRECT_URL` in `.env`.
2. **Create tables + admin login:** `npm run setup`

> Money is stored in whole paise. Upgrading an existing database from the older rupee (Float) columns? Follow [docs/money-to-paise.md](docs/money-to-paise.md) instead of `db:push`.

3. **GitHub:** push this folder to a new (private) repository.
4. **Vercel:** sign in at [vercel.com](https://vercel.com) with GitHub -> **Add New -> Project**
   -> import the repo. Leave the build settings as detected. Under **Environment Variables** add
   `DATABASE_URL`, `DIRECT_URL` and `AUTH_SECRET` (same values as your `.env`), then **Deploy**.
5. Open the `*.vercel.app` URL, sign in and change the admin password under Settings.

Every push to `main` redeploys automatically (other branches get preview URLs).
Neon keeps daily backups / point-in-time restore.

If you change an environment variable later, redeploy (Deployments -> ... -> Redeploy) for it
to take effect.

> Vercel's free **Hobby** plan is for non-commercial use. For a live business, upgrade to Pro,
> or host on [Render](https://render.com) instead (free web service; build
> `npm install && npm run build`, start `npm start`, same env vars; sleeps when idle).

Notes: the login-attempt limiter is in memory, so on serverless it is best-effort only.
`npm run db:demo` loads sample data. Never run it against the live database.

## Project layout

```
prisma/schema.prisma      database models
prisma/seed.ts            admin login, price list, starter inventory (+ --demo data)
src/middleware.ts         redirects signed-out users to /login
src/lib/                  auth, db client, analytics queries, formatting helpers
src/app/login/            sign-in page
src/app/(portal)/         all portal pages; each folder has page.tsx + actions.ts
src/app/receipt/[id]/     printable receipt
```
