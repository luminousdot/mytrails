# Hosting My Trails on Vercel

Date: 4 Dec 2026. Status: agreed with Vlada ("you pick a stack, I agree").

## Why things change

Vercel runs the app as functions with no lasting disk. Two parts of the app write files today and would lose them on every deploy:

- **Accounts** (Better Auth) live in a SQLite file, `data/db/mytrails.sqlite`.
- **Organiser tools** keep submissions, published races and reports as JSON in `data/organizer/`, and photo uploads in `public/uploads/`.

The race dataset (`data/races.json`, profiles, routes, GPX) is read-only and ships with the build, so it stays as it is.

## Stack

| Need | Pick | Free plan | Why |
|---|---|---|---|
| App | Vercel Hobby | yes (non-commercial) | Next.js home; Pro if My Trails earns money |
| Database | Neon Postgres (Vercel Marketplace) | yes | Sleeps when idle and wakes on the next request, never pauses the project (unlike Supabase free). Same as betablok-gym. Env vars land in the Vercel project. |
| Uploads | Vercel Blob | yes | Organiser photos, served from a CDN |
| Email codes | Resend (Vercel Marketplace) | yes | Sign-in codes; needs a sending domain |

## Plan

1. Accounts: Better Auth on Neon when `DATABASE_URL` is set, SQLite file otherwise (local dev unchanged). Migrations run as today.
2. Organiser store: the JSON files become Postgres tables (same shapes, JSONB rows); uploads go to Blob when `BLOB_READ_WRITE_TOKEN` is set.
3. Mail: `sendSignInCode` sends through Resend when `RESEND_API_KEY` is set.
4. Callback URLs: add the Vercel domain to Google and Strava (Vlada does this; ask before touching Strava).

## Vlada's steps (accounts and terms are theirs to accept)

- `vercel link` (creates the project), then in the Vercel dashboard: Storage → Neon, Storage → Blob, Integrations → Resend.
- Env vars to add by hand: `BETTER_AUTH_SECRET`, `SUPERADMIN_EMAILS`, `STRAVA_*`, `GOOGLE_*`.
