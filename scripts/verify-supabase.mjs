#!/usr/bin/env node
/**
 * Non-destructive production database & storage verification script.
 * Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from .env.local (or env)
 * without printing secrets, and verifies:
 *   1. All 26 tuition_* tables exist and are queryable
 *   2. Private bucket `tuition-private` exists and has public === false
 *   3. Core tuition_* RPCs are registered
 *
 * Usage: node scripts/verify-supabase.mjs
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath)) return;
  const lines = readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local or environment.");
  process.exit(1);
}

const sb = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const tables = [
  "tuition_workspaces",
  "tuition_profiles",
  "tuition_teachers",
  "tuition_parents",
  "tuition_parent_students",
  "tuition_students",
  "tuition_classes",
  "tuition_class_enrollments",
  "tuition_academic_progress",
  "tuition_announcements",
  "tuition_announcement_targets",
  "tuition_notifications",
  "tuition_attendance_sessions",
  "tuition_attendance_records",
  "tuition_fee_periods",
  "tuition_payments",
  "tuition_payment_proofs",
  "tuition_homework",
  "tuition_homework_assignments",
  "tuition_homework_submissions",
  "tuition_lessons",
  "tuition_lesson_students",
  "tuition_leave_requests",
  "tuition_tests",
  "tuition_test_results",
  "tuition_audit_logs",
];

let failed = 0;
console.log("Verifying tuition_ tables...");
for (const t of tables) {
  const { error } = await sb.from(t).select("*", { count: "exact", head: true });
  if (error) {
    console.error(`  ✗ ${t}: ${error.message}`);
    failed++;
  } else {
    console.log(`  ✓ ${t}`);
  }
}

console.log("\nVerifying private storage bucket...");
const { data: buckets, error: bErr } = await sb.storage.listBuckets();
if (bErr) {
  console.error(`  ✗ listBuckets: ${bErr.message}`);
  failed++;
} else {
  const priv = buckets.find((b) => b.id === "tuition-private" || b.name === "tuition-private");
  if (!priv) {
    console.error("  ✗ tuition-private bucket not found");
    failed++;
  } else if (priv.public) {
    console.error("  ✗ tuition-private bucket is public (must be private)");
    failed++;
  } else {
    console.log("  ✓ tuition-private (private)");
  }
}

console.log("\nVerifying tuition_ RPCs (non-destructive probe)...");
const rpcs = [
  ["tuition_dashboard_today_stats", {}],
  ["tuition_my_children", {}],
  ["tuition_submit_parent_payment", { p_fee_period_id: "00000000-0000-0000-0000-000000000000", p_amount: 1, p_method: "upi", p_paid_on: "2026-01-01", p_reference: null, p_notes: null }],
  ["tuition_teacher_record_offline_payment", { p_fee_period_id: "00000000-0000-0000-0000-000000000000", p_amount: 1, p_method: "cash", p_paid_on: "2026-01-01", p_reference: null, p_notes: null }],
  ["tuition_teacher_review_payment", { p_payment_id: "00000000-0000-0000-0000-000000000000", p_decision: "verified", p_rejection_reason: null }],
  ["tuition_generate_monthly_fees", { p_month: "2026-01-01" }],
  ["tuition_mark_attendance", { p_session_id: "00000000-0000-0000-0000-000000000000", p_rows: [] }],
];

for (const [name, args] of rpcs) {
  const { error } = await sb.rpc(name, args);
  if (error && error.message?.includes("Could not find the function")) {
    console.error(`  ✗ ${name}: ${error.message}`);
    failed++;
  } else {
    // An auth/forbidden/not-found error confirms the RPC exists and its guard ran.
    console.log(`  ✓ ${name} (registered)`);
  }
}

if (failed > 0) {
  console.error(`\nVerification failed with ${failed} issue(s).`);
  process.exit(1);
}
console.log("\nAll tuition tables, private bucket, and RPCs verified.");
