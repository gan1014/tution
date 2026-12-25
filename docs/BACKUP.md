# Backup & restore

## What to back up

| Data | Where it lives | How |
|---|---|---|
| All application data | Supabase Postgres | nightly automated + on-demand export |
| Uploaded photos/proofs | Supabase Storage (`homework-photos`, `payment-proofs`, `attachments`) | Storage snapshots / rclone |
| App source | Git | already versioned |
| Env vars | Vercel settings + password manager | manual |

Demo mode needs no backup — data resets to seed on restart by design.

## 1. Automated backups (do this first)

Supabase → **Database → Backups**: enable **PITR** (point-in-time recovery) or daily backups on the paid tier. On the free tier, schedule a daily pg_dump (below).

## 2. On-demand logical backup

### With Supabase CLI

```bash
npx supabase db dump --file backup-$(date +%F).sql
```

### With pg_dump directly

```bash
PGPASSWORD='<db-password>' pg_dump \
  -h db.<project-ref>.supabase.co -p 5432 \
  -U postgres -d postgres \
  --no-owner --no-privileges \
  -f backup-$(date +%F).sql
```

Connection string: Supabase → Project Settings → Database.

## 3. Storage (photos) backup

```bash
# rclone example — configure a remote for supabase storage first
rclone sync supabase:homework-photos backups/homework-photos/
rclone sync supabase:payment-proofs  backups/payment-proofs/
```

Or export via the dashboard: Storage → bucket → select files → Download.

## 4. What a full backup looks like

```
backups/
  2026-12-20.sql          # schema + data
  storage/
    homework-photos/      # images
    payment-proofs/
  env-vars.txt            # password-manager export of Vercel env (optional)
```

Retention suggestion: 30 daily, 12 monthly.

## 5. Restore

### Logical restore (new or existing project)

```bash
# into a fresh project
psql -h db.<ref>.supabase.co -U postgres -d postgres -f backup-2026-12-20.sql
```

> Run migrations first on an empty database (001→004) **only if** the dump predates them; a full `pg_dump` already contains the schema.

### Point-in-time recovery

Supababase → Database → Backups → PITR → choose timestamp → restore (creates a *new* project; repoint `NEXT_PUBLIC_SUPABASE_URL` + keys at it).

### Storage restore

```bash
rclone sync backups/homework-photos/ supabase:homework-photos/
```

## 6. Verify a backup (quarterly)

1. Restore the dump into a scratch project.
2. Run `node scripts/smoke.mjs https://<scratch-app>` against an app pointed at it.
3. Spot-check: a known student, a recent attendance session, a payment receipt.
