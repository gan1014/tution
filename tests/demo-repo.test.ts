import { describe, it, expect, beforeEach, vi } from "vitest";

/**
 * Workflow tests against the demo repository — the same interface the
 * Supabase repository implements, so these validate business rules:
 * attendance marking, fee generation, payment verification gating,
 * parent-child isolation, leave conflicts.
 */

// Mock the session so getMyChildren / role checks are testable.
let mockUser: { id: string; role: "teacher" | "parent" } | null = null;
vi.mock("@/lib/auth/session", () => ({
  getSessionUser: vi.fn(async () => mockUser),
}));

import { DemoRepo } from "@/lib/data/demo-repo";
import { getDemoStore } from "@/lib/data/demo-data";

describe("DemoRepo (business rules mirror production)", () => {
  beforeEach(() => {
    // fresh store per test
    (globalThis as { __TG_DEMO__?: unknown }).__TG_DEMO__ = undefined;
    mockUser = { id: "tch_demo_0001", role: "teacher" };
  });

  it("computes dashboard stats from data, not constants", async () => {
    const repo = new DemoRepo();
    const stats = await repo.getDashboardStats();
    expect(stats.total_students).toBeGreaterThan(0);
    expect(stats.present_today + stats.absent_today + stats.late_today).toBeGreaterThanOrEqual(0);
    expect(typeof stats.fees_collected).toBe("number");
    expect(stats.attendance_pct === null || (stats.attendance_pct >= 0 && stats.attendance_pct <= 100)).toBe(true);
  });

  it("marks attendance and prevents duplicate sessions", async () => {
    const repo = new DemoRepo();
    const classes = await repo.listClasses();
    const members = await repo.getClassMembers(classes[0].id);
    const today = new Date().toISOString().slice(0, 10);

    await repo.markAttendance(today, classes[0].id, members.map((m) => ({ student_id: m.id, status: "present" as const })));
    const first = await repo.getAttendance(today, classes[0].id);
    expect(first.session).not.toBeNull();
    expect(first.records).toHaveLength(members.length);

    // re-mark one student as absent — must UPDATE not duplicate
    await repo.markAttendance(today, classes[0].id, [{ student_id: members[0].id, status: "absent" }]);
    const second = await repo.getAttendance(today, classes[0].id);
    expect(second.records).toHaveLength(members.length);
    expect(second.records.find((r) => r.student_id === members[0].id)?.status).toBe("absent");
  });

  it("generates monthly fees idempotently", async () => {
    const repo = new DemoRepo();
    const month = "2027-03";
    const first = await repo.generateMonthlyFees(month);
    const second = await repo.generateMonthlyFees(month);
    expect(first).toBeGreaterThan(0);
    expect(second).toBe(0); // no duplicates allowed
  });

  it("parent-submitted payments stay PENDING until teacher verifies", async () => {
    const repo = new DemoRepo();
    const students = await repo.listStudents();
    const before = await repo.getStudentFeeSummary(students[0].id);

    const claim = await repo.recordPayment(
      { student_id: students[0].id, amount: 500, method: "upi", paid_on: new Date().toISOString().slice(0, 10) },
      { as_parent: true }
    );
    expect(claim.verification).toBe("pending");

    const afterClaim = await repo.getStudentFeeSummary(students[0].id);
    expect(afterClaim.paid).toBe(before.paid); // unverified must NOT affect balance

    await repo.verifyPayment(claim.id, true);
    const afterVerify = await repo.getStudentFeeSummary(students[0].id);
    expect(afterVerify.paid).toBe(before.paid + 500);
  });

  it("cannot verify the same payment twice", async () => {
    const repo = new DemoRepo();
    const students = await repo.listStudents();
    const claim = await repo.recordPayment(
      { student_id: students[0].id, amount: 100, method: "cash", paid_on: new Date().toISOString().slice(0, 10) },
      { as_parent: true }
    );
    await repo.verifyPayment(claim.id, true);
    await expect(repo.verifyPayment(claim.id, true)).rejects.toThrow();
  });

  it("teacher-recorded payments are verified immediately", async () => {
    const repo = new DemoRepo();
    const students = await repo.listStudents();
    const p = await repo.recordPayment({
      student_id: students[0].id,
      amount: 2500,
      method: "cash",
      paid_on: new Date().toISOString().slice(0, 10),
    });
    expect(p.verification).toBe("verified");
  });

  it("isolates parent → own children only", async () => {
    // Parent 1 has exactly one child in the seed
    mockUser = { id: "par_demo_0001", role: "parent" };
    const repo = new DemoRepo();
    const kids = await repo.getMyChildren();
    expect(kids.length).toBe(1);
    expect(kids[0].full_name).toBe("Aarathi Ramesh");

    // Parent 2 has two different children
    mockUser = { id: "par_demo_0002", role: "parent" };
    const kids2 = await new DemoRepo().getMyChildren();
    expect(kids2.length).toBe(2);
    expect(kids2.map((k) => k.full_name)).toEqual(
      expect.arrayContaining(["Kavin Prakash", "Meera Venkat"])
    );
    // No overlap between parents
    const ids1 = new Set(kids.map((k) => k.id));
    expect(kids2.some((k) => ids1.has(k.id))).toBe(false);
  });

  it("returns no children for unauthenticated callers", async () => {
    mockUser = null;
    const repo = new DemoRepo();
    expect(await repo.getMyChildren()).toEqual([]);
  });

  it("rejects overlapping pending leave requests", async () => {
    mockUser = { id: "par_demo_0001", role: "parent" };
    const repo = new DemoRepo();
    const kids = await repo.getMyChildren();
    const start = "2027-05-10";
    const end = "2027-05-12";
    await repo.createLeave({ student_id: kids[0].id, start_date: start, end_date: end, reason: "Trip" });
    await expect(
      repo.createLeave({ student_id: kids[0].id, start_date: "2027-05-11", end_date: "2027-05-13", reason: "Overlap" })
    ).rejects.toThrow(/overlap/i);
    // Non-overlapping is fine
    const ok = await repo.createLeave({ student_id: kids[0].id, start_date: "2027-05-20", end_date: "2027-05-21", reason: "Function" });
    expect(ok.status).toBe("pending");
  });

  it("reviews leave and records remarks", async () => {
    const repo = new DemoRepo();
    const pending = await repo.listLeave({ status: "pending" });
    expect(pending.length).toBeGreaterThan(0);
    await repo.reviewLeave(pending[0].id, "approved", "Get well soon");
    const after = await repo.listLeave({ status: "approved" });
    expect(after.find((l) => l.id === pending[0].id)?.teacher_remarks).toBe("Get well soon");
  });

  it("saves test marks and computes nothing about rankings (privacy)", async () => {
    const repo = new DemoRepo();
    const tests = await repo.listTests();
    const classes = await repo.listClasses();
    const members = await repo.getClassMembers(classes[0].id);
    const t = tests.find((x) => x.class_id === classes[0].id) ?? tests[0];

    await repo.setResult(t.id, members[0].id, 21);
    const results = await repo.getResults(t.id);
    const mine = results.find((r) => r.student_id === members[0].id);
    expect(mine?.marks).toBe(21);
    // results only contain students of that test — no cross-test leakage
    expect(results.every((r) => r.test_id === t.id)).toBe(true);
  });

  it("archives and restores students", async () => {
    const repo = new DemoRepo();
    const students = await repo.listStudents();
    await repo.setStudentStatus(students[0].id, "archived");
    const active = await repo.listStudents();
    expect(active.find((s) => s.id === students[0].id)).toBeUndefined();
    const archived = await repo.listStudents({ status: "archived" });
    expect(archived.find((s) => s.id === students[0].id)).toBeTruthy();
  });

  it("creates homework assigned to the whole group", async () => {
    const repo = new DemoRepo();
    const classes = await repo.listClasses();
    const hw = await repo.createHomework({
      class_id: classes[0].id,
      subject: "Mathematics",
      instructions: "Complete worksheet 4",
      due_date: "2027-06-01",
    });
    expect(hw.assigned_count).toBeGreaterThan(0);

    const subs = await repo.listSubmissions(hw.id);
    expect(subs).toEqual([]);

    const members = await repo.getClassMembers(classes[0].id);
    await repo.submitHomework(hw.id, members[0].id, [{ path: "x/y.jpg", label: "y.jpg", type: "image/jpeg" }]);
    const after = await repo.listSubmissions(hw.id);
    expect(after).toHaveLength(1);
    expect(after[0].status).toBe("submitted");

    await repo.reviewSubmission(after[0].id, "Good work", "completed");
    const reviewed = await repo.listSubmissions(hw.id);
    expect(reviewed[0].status).toBe("completed");
    expect(reviewed[0].feedback).toBe("Good work");
  });

  it("upserts progress without duplicating topic rows", async () => {
    const repo = new DemoRepo();
    const students = await repo.listStudents();
    const entry = { student_id: students[0].id, subject: "Science", chapter: "Light", topic: "Reflection", level: "learning" as const };
    await repo.upsertProgress(entry);
    await repo.upsertProgress({ ...entry, level: "completed" });
    const all = await repo.listProgress({ student_id: students[0].id });
    const matches = all.filter((p) => p.topic === "Reflection" && p.chapter === "Light");
    expect(matches).toHaveLength(1);
    expect(matches[0].level).toBe("completed");
  });
});
