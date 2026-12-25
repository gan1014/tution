# The Girls — Tuition Management App

A production-grade, mobile-first web application for managing a tuition centre with **two roles only**:

| Role | Login | Scope |
|---|---|---|
| **Teacher / Admin** | Email + password (Supabase Auth) | Everything: students, parents, attendance, lessons, homework, progress, tests, fees, announcements, reports |
| **Parent** | Invitation-only email + password | **Only their own children**: attendance, lessons, homework submission, fees, notices |

> There is **no student login** and **no public registration**. Parents are created via teacher invitations (or the secure first-teacher onboarding token).

## Highlights

- 📱 **Mobile-first PWA** — installable, offline fallback, safe-area bottom navigation, tables become cards on small screens
- 🎨 **Four brand colors** (Blush Pop, Almond Cream, Rose Kiss, Deep Cocoa) via CSS variables — no random gradients
- 🌐 **English + Tamil** i18n (100+ key dictionaries with parity tests; Tamil uses Noto Sans Tamil, never calligraphy)
- 💬 **WhatsApp click-to-links** using only the configured number (`NEXT_PUBLIC_TEACHER_WHATSAPP`); nothing is ever invented
- 📸 **Homework**: teacher assigns → parent uploads photo → teacher reviews with feedback
- 💰 **Fees**: parent-reported payments stay *pending* until a teacher verifies; partial payments; printable receipts
- 🛡️ **Security**: RLS on every table, server-side role guards on every mutation, private storage buckets, audit logs, hashed single-use onboarding tokens
- 🗄️ **Dual-mode data layer**: runs on **demo seed data** until Supabase env vars are set, then switches to the real database — same interface both ways

## Quick start (demo mode — zero setup)

```bash
npm install
npm run dev
# open http://localhost:3000
```

Without Supabase credentials the app runs in **demo mode** on seeded sample data:

| Role | Demo account |
|---|---|
| Teacher | shown on the login screen (one click) |
| Parent | shown on the login screen (one click) |

Demo data is clearly labelled with the Demo banner. **It is never mixed with production records.**

## Production mode

See **[docs/SETUP.md](docs/SETUP.md)** for Supabase setup, **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)** for Vercel,
**[docs/SECURITY.md](docs/SECURITY.md)** for the security model and **[docs/BACKUP.md](docs/BACKUP.md)** for backups.

In short:

1. Create a Supabase project, run `supabase/migrations/` in order (or `supabase db push`).
2. Copy `.env.example` → `.env.local` and fill the Supabase values (from *Project Settings → API*).
3. Set `ONBOARDING_TOKEN` and open `/login?onboard=<token>` once to create the first teacher.
4. Invite parents from **Teacher → Parents**; they set their password via the emailed link.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build (type-checks first) |
| `npm run start` | Serve the production build |
| `npm test` | 98 unit/integration tests (vitest): i18n parity, business rules, RLS guard-rails |
| `node scripts/smoke.mjs` | 44-check E2E smoke against a running server (auth, roles, isolation) |
| `node scripts/download-fonts.mjs` | Re-download self-hosted woff2 fonts |
| `node scripts/generate-icons.mjs` | Regenerate PWA icons with sharp |

## Project layout

```
supabase/migrations/   001 schema · 002 RLS · 003 functions/RPC · 004 onboarding
src/lib/               env, i18n (en/ta), types, auth, data layer (demo + supabase), actions
src/components/        ui primitives, shell/nav, feature components (teacher + parent)
src/app/               login, accept-invite, teacher/* (12 sections), parent/* (8 sections)
public/                manifest, service worker, self-hosted fonts, icons
tests/                 vitest suites
scripts/               fonts, icons, smoke test
docs/                  setup, deployment, security, backup
```

## Design authority

The mobile wireframes uploaded with the brief (pill buttons/inputs, circular icon grids, bottom sheets,
quarter-circle decoration, sparkles) drive the visual language on every screen — one consistent system
across the whole app, not generic dashboard templates.
