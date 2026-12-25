# Deployment — Vercel

## 1. Prerequisites

- Supabase project fully set up ([SETUP.md](SETUP.md)) with migrations run and first teacher created.
- Repository pushed to GitHub/GitLab/Bitbucket.

## 2. Import to Vercel

1. https://vercel.com/new → import the repository.
2. Framework preset: **Next.js** (auto-detected — no changes needed).

## 3. Environment variables

Add all variables from `.env.example` in *Project → Settings → Environment Variables* (Production + Preview + Development):

| Variable | Where it comes from |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | same page (anon public) |
| `SUPABASE_SERVICE_ROLE_KEY` | same page (service_role) — **server only** |
| `NEXT_PUBLIC_SITE_URL` | `https://your-domain.vercel.app` (or custom domain) |
| `NEXT_PUBLIC_TEACHER_WHATSAPP` | optional, E.164 format |
| `ONBOARDING_TOKEN` | your random token (only needed until first teacher exists) |

`NEXT_PUBLIC_*` values are inlined at build time — set them **before** the first deploy.

## 4. Deploy

Push to the production branch (main). Vercel builds and deploys.

Build command: `npm run build` (default) — includes `tsc` type-checking.

## 5. Post-deploy verification (do not skip)

Run the smoke suite against the live URL:

```bash
node scripts/smoke.mjs https://your-domain.vercel.app
```

Expected: **44 passed, 0 failed**.

Then manually confirm:

1. `/login` renders with the correct fonts (not fallback system font).
2. Demo banner **absent** (you are on Supabase vars).
3. Sign in as the teacher created in setup → dashboard shows your real counts.
4. Invite a parent, accept it on a phone, submit homework with a photo → teacher sees it for review.
5. Teacher verifies a fee payment → parent's balance updates.
6. Add to Home Screen on Android/iOS → app opens standalone (PWA).

## 6. Custom domain

Vercel → Project → Settings → Domains → add domain, then set `NEXT_PUBLIC_SITE_URL` to the https:// URL and redeploy. Update Supabase → Authentication → URL Configuration with the site URL too (for invite emails).

## Rollback

Vercel → Deployments → pick a previous deployment → **Promote to Production**. Database migrations are forward-only: keep `supabase/migrations/` in git so schema and app stay in sync.
