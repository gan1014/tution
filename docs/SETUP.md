# Setup — Supabase (production database)

The app runs in **demo mode** until Supabase env vars exist. Follow these steps to go live on real data.

## 1. Create the project

1. Create a project at https://supabase.com/dashboard → **New project**.
2. Choose a strong database password and store it in your password manager.
3. Note the **Project URL** and **anon public key** from *Project Settings → API* (also called "Project Settings → Data API").

## 2. Run the migrations

Run each file in `supabase/migrations/` **in numeric order** in the SQL Editor (or use the CLI):

```
001_schema.sql       tables, indexes, constraints
002_rls.sql          row-level security policies + helper functions
003_functions.sql    RPCs (mark_attendance, verify_payment, generate_monthly_fees, …) + private storage buckets
004_onboarding.sql   secure first-teacher onboarding
```

CLI alternative:

```bash
npx supabase link --project-ref <project-id>
npx supabase db push
```

## 3. Environment variables

Copy `.env.example` to `.env.local` (local) and set the same values in Vercel (production):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-public-key>          # safe to expose — RLS protects data
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>             # server only, NEVER expose
NEXT_PUBLIC_SITE_URL=http://localhost:3000               # production: your https:// domain
NEXT_PUBLIC_TEACHER_WHATSAPP=+91XXXXXXXXXX               # optional, for click-to-WhatsApp
ONBOARDING_TOKEN=<long-random-string>                    # one-time first-teacher setup
```

Generate `ONBOARDING_TOKEN` yourself, e.g. `openssl rand -hex 32`. It is compared with a constant-time-ish equality check and is **single-use** (consumed on first teacher creation).

> The anon key is designed for client use — it is protected by RLS. The service-role key bypasses RLS and must only ever live in server env vars.

## 4. Create the first teacher

With the server running and `ONBOARDING_TOKEN` set:

```
/login?onboard=<your-token>
```

This creates the first teacher account **once**. The token is then consumed and the endpoint refuses further use. There is deliberately **no public admin/signup endpoint**.

> In demo mode this URL is inert — onboarding requires Supabase mode.

## 5. Invite parents

Teacher portal → **Parents** → *Invite parent* → enter name, email, children → **Send invitation**.

The invite link (`/accept-invite?token=…`) is shown to the teacher to share over WhatsApp/whatever they prefer. In production with email configured, Supabase Auth delivers the password-setup email automatically. The token is single-use and expires (see `parent_invitations` table).

## 6. Verify you are really on production data

- The **Demo banner is gone** (demo mode only).
- Creating a student shows up after reload (it is in Postgres, not memory).
- Supabase → Table Editor shows rows in `tuition_students`, `tuition_attendance_sessions`, `tuition_payments`, …
- Run `npm run verify:db` to verify all 26 `tuition_` tables, `tuition-private` storage bucket, and `tuition_*` RPCs.

## Local development against production data

Not recommended. If you do, use `.env.local` locally but never commit it (`.gitignore` covers it).
