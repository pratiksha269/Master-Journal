# Harsh & Pratiksha Journal

A private, two-person journal and shared planning space built with Next.js App Router, TypeScript, Tailwind CSS, and Supabase. Pratiksha also has a private period tracker.

## Local setup

Requirements: Node.js 22.18+ and npm. Create a Supabase project (or start the local Supabase stack), then install dependencies and configure the app:

```bash
npm install
cp .env.example .env.local
```

Set these values in `.env.local`:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key used by the app |
| `SUPABASE_URL` | Same project URL, read by the trusted provisioning script |
| `SUPABASE_PUBLISHABLE_KEY` | Same publishable key, server-side alias |
| `SUPABASE_SECRET_KEY` | Trusted local provisioning script only; never use in client code or expose publicly |
| `SUPABASE_JWKS_URL` | Optional; not used by this app |
| `HARSH_PASSWORD` | Strong password for the `harsh` account, at least 12 characters |
| `PRATIKSHA_PASSWORD` | Strong password for the `pratiksha` account, at least 12 characters |

Run the app with `npm run dev`, then open [http://localhost:3000](http://localhost:3000). `npm run typecheck` checks the TypeScript project.

## Migrations, Auth users, and seed data

1. Apply all SQL files in `supabase/migrations/` in filename order in the Supabase SQL Editor, or link the Supabase CLI to your project and run `supabase db push`.
2. In `.env.local`, set the secret key and two different strong passwords. Provision exactly the two application accounts and matching `profiles` rows:

   ```bash
   npm run seed:users
   ```

   This creates or updates `harsh@journal.local` / `pratiksha@journal.local`, confirms them, and upserts the `Harsh` / `Pratiksha` profiles. The app maps the two allowed usernames to those internal emails only in its server-side login handler. Do not enable public sign-up.
3. Run `supabase/seed.sql` in the Supabase SQL Editor. For local Supabase, start the stack, apply migrations without resetting data (`supabase migration up`), run `npm run seed:users` using the local API/service-role values from `supabase status`, then run `seed.sql` in the local Studio SQL Editor. Avoid `supabase db reset` after provisioning accounts, since a database reset also removes those Auth users. The SQL seed is repeatable and inserts each user's starter categories, journal items, shared Together space, and Pratiksha's default period settings without duplicating existing starter rows.

The seed's listed starter items are: Health (Badminton; Workout / Mobility with two sub-items), Career (Core Study Topics with three sub-items), Vacation (National and International Bucket Lists with their listed sub-items), and one shared Together category (Massage, Stand-up Comedy, and Date Ideas).

## Deploy to Vercel

1. Push the repository to GitHub and import it into Vercel.
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to the Vercel project's Production, Preview, and Development environments as needed.
3. Apply the migration and seed the production Supabase project using the steps above. Provision account passwords in a trusted local/admin environment; do **not** set the secret key or account-password variables in Vercel.
4. Deploy. Supabase Auth sessions are refreshed by Next.js middleware; private pages require an authenticated profile.

## Verification checklist

- Sign in as `harsh` and `pratiksha`; invalid credentials show a helpful error.
- As Harsh, attempt to open `/tracker/period` directly; the server redirects to the dashboard. Verify period tables cannot be read or changed with Harsh's authenticated session.
- Create a private category/item as each user and verify the other user's session cannot read or modify it (RLS).
- Edit/check off a Together item as both users; verify both can see shared data and that check-ins identify the member who completed them.
- Change Analytics, streak, category-breakdown, Together, and date-range settings; verify the dashboard responds to each setting.
- As Pratiksha, log a period day, add/edit/delete a cycle record, and verify JSON/CSV exports. Confirm estimated calendar/dashboard dates are clearly labeled as estimates.

## Notes

- All application tables have RLS enabled. Private journal rows are scoped to their owner; the single shared category is visible to both configured profiles. Period tables require the authenticated profile to be Pratiksha.
- Shared journal check-ins have one row per member, item, and day, preserving actor attribution rather than overwriting the other person's completion.
- Period estimates are informational only, not medical advice. They should not be used for contraception or diagnosis.
