import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Schema & RLS guard-rails: the SQL migrations must keep RLS enabled on
 * every tuition_ table and keep critical constraints intact.
 */
const root = path.resolve(__dirname, "..");
const schema = readFileSync(path.join(root, "supabase/migrations/001_schema.sql"), "utf8");
const rls = readFileSync(path.join(root, "supabase/migrations/002_rls.sql"), "utf8");
const fns = readFileSync(path.join(root, "supabase/migrations/003_functions.sql"), "utf8");

describe("database migrations", () => {
  const tables = [
    "tuition_workspaces", "tuition_profiles", "tuition_teachers", "tuition_parents", "tuition_students",
    "tuition_parent_students", "tuition_classes", "tuition_class_enrollments",
    "tuition_attendance_sessions", "tuition_attendance_records", "tuition_lessons", "tuition_lesson_students",
    "tuition_homework", "tuition_homework_assignments", "tuition_homework_submissions",
    "tuition_academic_progress", "tuition_tests", "tuition_test_results",
    "tuition_fee_periods", "tuition_payments", "tuition_payment_proofs",
    "tuition_announcements", "tuition_announcement_targets", "tuition_leave_requests",
    "tuition_notifications", "tuition_audit_logs",
  ];

  it.each(tables)("creates table %s", (t) => {
    expect(schema).toMatch(new RegExp(`create table ${t}\\b`));
  });

  it.each(tables)("enables RLS on %s", (t) => {
    expect(rls).toMatch(new RegExp(`alter table ${t} enable row level security`));
  });

  it("attendance has unique (session, student) constraint", () => {
    expect(schema).toMatch(/unique\s*\(\s*session_id,\s*student_id\s*\)/);
  });

  it("attendance sessions unique per class+date", () => {
    expect(schema).toMatch(/unique\s*\(\s*class_id,\s*session_date\s*\)/);
  });

  it("test results unique per test+student", () => {
    expect(schema).toMatch(/unique\s*\(\s*test_id,\s*student_id\s*\)/);
  });

  it("payments always carry a verification state defaulting to pending", () => {
    expect(schema).toMatch(/verification verification_status not null default 'pending'/);
  });

  it("parent links are composite-keyed", () => {
    expect(schema).toMatch(/primary key \(parent_id, student_id\)/);
  });

  it("fee periods unique per student per period", () => {
    expect(schema).toMatch(/unique\s*\(\s*student_id,\s*period_start,\s*period_end\s*\)/);
  });

  it("workspace-scoped foreign keys exist for core tables", () => {
    expect(schema).toMatch(/workspace_id uuid not null references tuition_workspaces/);
  });

  it("parent cannot verify payments in RLS (verification only via teacher RPC)", () => {
    expect(rls).toMatch(/payments_insert_parent_claim[\s\S]*?verification = 'pending'/);
    expect(fns).toMatch(/create or replace function tuition_teacher_review_payment[\s\S]*?if not is_teacher\(\) then\s*raise exception 'forbidden'/);
    expect(fns).toMatch(/create or replace function tuition_submit_parent_payment[\s\S]*?if not is_parent_of\(p_student_id\)/);
    expect(fns).toMatch(/create or replace function tuition_teacher_record_offline_payment[\s\S]*?if not is_teacher\(\)/);
  });

  it("tuition_mark_attendance is teacher-only", () => {
    expect(fns).toMatch(/function tuition_mark_attendance[\s\S]*?if not is_teacher\(\) then\s*raise exception 'forbidden'/);
  });

  it("helpers are SECURITY DEFINER to avoid RLS recursion", () => {
    expect(rls).toMatch(/function is_parent_of\([^)]*\) returns boolean\s*\nlanguage sql stable security definer/);
    expect(rls).toMatch(/function auth_role\(\)[\s\S]*?security definer/);
  });

  it("parent visibility helper restricts to linked children", () => {
    expect(rls).toMatch(/visible_student_ids[\s\S]*?tuition_parent_students[\s\S]*?parent_id = auth\.uid\(\)/);
  });

  it("onboarding token is single-use", () => {
    const onboarding = readFileSync(path.join(root, "supabase/migrations/004_onboarding.sql"), "utf8");
    expect(onboarding).toMatch(/used_at timestamptz/);
    expect(onboarding).toMatch(/token_hash text not null unique/);
    expect(onboarding).toMatch(/if v_claim is null or v_claim\.used_at is not null then\s*raise exception/);
  });

  it("storage bucket tuition-private is private (not public)", () => {
    expect(fns).toMatch(/'tuition-private',\s*'tuition-private',\s*false/);
    expect(fns).not.toMatch(/,\s*true,\s*\d+,\s*array\[.*image/);
  });
});
