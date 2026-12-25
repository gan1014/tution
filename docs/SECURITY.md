# Security model

## Roles

Exactly two roles exist: `teacher` and `parent` (plus unauthenticated). There is no student login.

- Every server action starts with a role guard (`requireUser` + role check) — the client never decides permissions.
- Route protection happens twice: middleware (redirects) and each portal layout (server-side guard that also `notFound()`s mismatched roles).
- Parent records are scoped by `parent_students`; parent actions verify **ownership of the specific child** before doing anything.

## Database (Postgres)

- **RLS enabled on all 26 tables** (guard-railed by `tests/schema.test.ts`).
- Teacher policies check `auth_role() = 'teacher'`; parent policies check membership (`is_parent_of`, `visible_student_ids`).
- Helper functions used inside policies are `security definer` to avoid RLS recursion.
- Critical mutations go through `SECURITY DEFINER` RPCs with explicit guards:
  - `tuition_mark_attendance` → teacher only
  - `tuition_submit_parent_payment` → linked parent only (`verification = 'pending'`)
  - `tuition_teacher_record_offline_payment` → teacher only (`verification = 'verified'`)
  - `tuition_teacher_review_payment` → teacher only (requires non-empty reason on rejection)
  - `tuition_generate_monthly_fees` → teacher only
- Constraints enforce integrity regardless of application code: unique attendance per session+student, unique marks per test+student, unique fee period per student, payment verification state column.

## Payment flow (teacher-verified only)

```
Parent submits proof  →  payments row created with verification='pending'
                           (does NOT reduce balance)
Teacher verifies      →  verification='verified'  (recomputes period status)
Teacher rejects       →  verification='rejected'
```

Parent-reported payments can never mark themselves paid.

## Authentication

- Supabase Auth (email + password) for production; passwords never touch this codebase.
- First teacher: single-use `ONBOARDING_TOKEN` (hashed in DB with pgcrypto, consumed atomically). No public registration endpoint exists.
- Parent invitations: single-use tokens stored with `expires_at`; accept page requires login-less password setup through Supabase's invite flow.
- Demo mode uses an HMAC-free but non-privileged cookie (`tg_demo_session`) that only works while `DEMO_MODE` is on; it carries no tokens and grants only seeded demo data.
- Logout clears the Supabase session cookie and the demo cookie.

## Session & middleware

- Middleware refreshes Supabase sessions and enforces role-based redirects (`/teacher/*` ↔ `/parent/*`).
- Locale preference (`tg_locale`) is a non-sensitive cookie.

## Storage

- Bucket `tuition-private` is **private** (`public = false`, 10 MB limit, JPG/PNG/WebP/PDF).
- Access goes through short-lived signed URLs minted after server-side workspace and parent-child ownership checks; filenames are sanitized and workspace-namespaced.

## Client data handling

- No localStorage as a database (only theme/locale/session presentation state; demo session is a cookie).
- No hardcoded dashboard numbers — every stat is computed from the data layer.
- WhatsApp links are only rendered when `NEXT_PUBLIC_TEACHER_WHATSAPP` is configured; the number is never invented. Messages are `encodeURIComponent`-ed.
- Error messages shown to users are i18n keys, not raw exception text.

## Secrets

- `.env.example` documents variables without values; `.env*` is git-ignored.
- No keys in source. Anon key is public-by-design; service-role key is server-only.

## Audit logs

Every teacher mutation writes an `audit_logs` row (action, entity, entity_id, details) surfaced on the dashboard activity feed.

## Known limitations (documented honestly)

- Invitation **emails** require Supabase Auth email deliverability; until then teachers share the invite link manually (the UI supports both).
- Demo-mode cookie is not signed — acceptable only because it activates without Supabase credentials and only serves seeded data.
- PDF export uses the browser's print dialog (`window.print()` with a print stylesheet) — no server-side PDF library in the dependency tree.
