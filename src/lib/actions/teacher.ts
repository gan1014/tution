"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getRepo } from "@/lib/data";
import { requireUser } from "@/lib/auth/session";
import type { AttendanceRow, HomeworkInput, LessonInput, StudentInput, TestInput } from "@/lib/data/contract";

function ok() {
  return { ok: true as const };
}
function fail(message: string) {
  return { ok: false as const, error: message };
}
async function runAction<T>(fn: () => Promise<T>, fallbackError = "common.error"): Promise<{ ok: true; value: T } | { ok: false; error: string }> {
  try {
    return { ok: true, value: await fn() };
  } catch (e) {
    return fail(e instanceof Error ? e.message : fallbackError);
  }
}

/** Wraps teacher mutations: server-side role check → repo → revalidate. */
async function teacherOnly() {
  try {
    return await requireUser("teacher");
  } catch {
    return null;
  }
}

// ---------------- students ----------------
const studentSchema = z.object({
  full_name: z.string().min(2).max(120),
  standard: z.string().max(40).optional().or(z.literal("")),
  school: z.string().max(160).optional().or(z.literal("")),
  date_of_birth: z.string().optional().or(z.literal("")),
  admission_date: z.string().optional().or(z.literal("")),
  monthly_fee: z.coerce.number().min(0).max(1_000_000).optional(),
  notes: z.string().max(2000).optional().or(z.literal("")),
});

export async function createStudentAction(_prev: unknown, formData: FormData) {
  const user = await teacherOnly();
  if (!user) return fail("auth.invalid");
  const parsed = studentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("students.empty");
  const repo = await getRepo();
  const data: StudentInput = {
    full_name: parsed.data.full_name,
    standard: parsed.data.standard || null,
    school: parsed.data.school || null,
    date_of_birth: parsed.data.date_of_birth || null,
    admission_date: parsed.data.admission_date || undefined,
    monthly_fee: parsed.data.monthly_fee ?? 0,
    notes: parsed.data.notes || null,
  };
  const res = await runAction(() => repo.createStudent(data), "students.empty");
  if (!res.ok) return res;
  revalidatePath("/teacher/students");
  return ok();
}

export async function updateStudentAction(studentId: string, _prev: unknown, formData: FormData) {
  const user = await teacherOnly();
  if (!user) return fail("auth.invalid");
  const parsed = studentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("students.empty");
  const repo = await getRepo();
  const res = await runAction(
    () =>
      repo.updateStudent(studentId, {
        ...parsed.data,
        standard: parsed.data.standard || null,
        school: parsed.data.school || null,
        date_of_birth: parsed.data.date_of_birth || null,
        notes: parsed.data.notes || null,
      }),
    "students.empty"
  );
  if (!res.ok) return res;
  revalidatePath(`/teacher/students/${studentId}`);
  revalidatePath("/teacher/students");
  return ok();
}

export async function setStudentStatusAction(studentId: string, status: "active" | "archived") {
  const user = await teacherOnly();
  if (!user) return fail("auth.invalid");
  const repo = await getRepo();
  const res = await runAction(() => repo.setStudentStatus(studentId, status), "students.empty");
  if (!res.ok) return res;
  revalidatePath("/teacher/students");
  return ok();
}

export async function linkParentAction(studentId: string, parentId: string) {
  const user = await teacherOnly();
  if (!user) return fail("auth.invalid");
  const repo = await getRepo();
  const res = await runAction(() => repo.linkParent(studentId, parentId), "parents.empty");
  if (!res.ok) return res;
  revalidatePath(`/teacher/students/${studentId}`);
  return ok();
}

// ---------------- groups ----------------
const groupSchema = z.object({
  name: z.string().min(2).max(120),
  subjects: z.string().min(1),
  schedule: z.string().max(160).optional().or(z.literal("")),
  student_ids: z.string().optional(),
});

export async function createGroupAction(_prev: unknown, formData: FormData) {
  const user = await teacherOnly();
  if (!user) return fail("auth.invalid");
  const parsed = groupSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("groups.empty");
  const repo = await getRepo();
  const res = await runAction(
    () =>
      repo.createClass({
        name: parsed.data.name,
        subjects: parsed.data.subjects.split(",").map((s) => s.trim()).filter(Boolean),
        schedule: parsed.data.schedule || undefined,
        student_ids: (parsed.data.student_ids ?? "").split(",").map((s) => s.trim()).filter(Boolean),
      }),
    "groups.empty"
  );
  if (!res.ok) return res;
  revalidatePath("/teacher/groups");
  return ok();
}

export async function archiveGroupAction(classId: string, archived: boolean) {
  const user = await teacherOnly();
  if (!user) return fail("auth.invalid");
  const repo = await getRepo();
  const res = await runAction(() => repo.setClassArchived(classId, archived), "groups.empty");
  if (!res.ok) return res;
  revalidatePath("/teacher/groups");
  return ok();
}

// ---------------- attendance ----------------
const attendanceSchema = z.object({
  session_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  class_id: z.string().min(1),
  rows: z.string().min(2), // JSON: [{student_id,status,remarks?}]
});

export async function markAttendanceAction(_prev: unknown, formData: FormData) {
  const user = await teacherOnly();
  if (!user) return fail("auth.invalid");
  const parsed = attendanceSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("att.empty");
  let rows: AttendanceRow[];
  try {
    rows = JSON.parse(parsed.data.rows);
    if (!Array.isArray(rows) || !rows.length) throw new Error();
  } catch {
    return fail("att.empty");
  }
  const schema = z.array(z.object({ student_id: z.string(), status: z.enum(["present", "absent", "late", "leave"]), remarks: z.string().optional() }));
  if (!schema.safeParse(rows).success) return fail("att.empty");
  const repo = await getRepo();
  const res = await runAction(() => repo.markAttendance(parsed.data.session_date, parsed.data.class_id, rows), "att.empty");
  if (!res.ok) return res;
  revalidatePath("/teacher/attendance");
  return { ...ok(), message: "att.saved" };
}

// ---------------- lessons ----------------
const lessonSchema = z.object({
  class_id: z.string().optional().or(z.literal("")),
  lesson_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  subject: z.string().min(1).max(80),
  chapter: z.string().max(160).optional().or(z.literal("")),
  topics_taught: z.string().max(2000).optional().or(z.literal("")),
  exercises_done: z.string().max(2000).optional().or(z.literal("")),
  topics_pending: z.string().max(2000).optional().or(z.literal("")),
  next_lesson: z.string().max(500).optional().or(z.literal("")),
  remarks: z.string().max(2000).optional().or(z.literal("")),
});

export async function createLessonAction(_prev: unknown, formData: FormData) {
  const user = await teacherOnly();
  if (!user) return fail("auth.invalid");
  const parsed = lessonSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("lessons.empty");
  const repo = await getRepo();
  const data: LessonInput = {
    ...parsed.data,
    class_id: parsed.data.class_id || null,
    chapter: parsed.data.chapter || null,
    topics_taught: parsed.data.topics_taught || null,
    exercises_done: parsed.data.exercises_done || null,
    topics_pending: parsed.data.topics_pending || null,
    next_lesson: parsed.data.next_lesson || null,
    remarks: parsed.data.remarks || null,
  };
  const res = await runAction(() => repo.createLesson(data), "lessons.empty");
  if (!res.ok) return res;
  revalidatePath("/teacher/lessons");
  return ok();
}

export async function deleteLessonAction(lessonId: string) {
  const user = await teacherOnly();
  if (!user) return fail("auth.invalid");
  const repo = await getRepo();
  const res = await runAction(() => repo.deleteLesson(lessonId), "lessons.empty");
  if (!res.ok) return res;
  revalidatePath("/teacher/lessons");
  return ok();
}

// ---------------- homework ----------------
const homeworkSchema = z.object({
  class_id: z.string().optional().or(z.literal("")),
  subject: z.string().min(1).max(80),
  chapter: z.string().max(160).optional().or(z.literal("")),
  instructions: z.string().min(3).max(4000),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function createHomeworkAction(_prev: unknown, formData: FormData) {
  const user = await teacherOnly();
  if (!user) return fail("auth.invalid");
  const parsed = homeworkSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("hw.empty");
  const repo = await getRepo();
  const data: HomeworkInput = {
    ...parsed.data,
    class_id: parsed.data.class_id || null,
    chapter: parsed.data.chapter || null,
    attachments: [],
  };
  const res = await runAction(() => repo.createHomework(data), "hw.empty");
  if (!res.ok) return res;
  revalidatePath("/teacher/homework");
  return ok();
}

export async function reviewSubmissionAction(_prev: unknown, formData: FormData) {
  const user = await teacherOnly();
  if (!user) return fail("auth.invalid");
  const submissionId = String(formData.get("submission_id") ?? "");
  const feedback = String(formData.get("feedback") ?? "");
  const status = String(formData.get("status") ?? "reviewed");
  if (!submissionId || !["reviewed", "completed"].includes(status)) return fail("hw.review");
  const repo = await getRepo();
  const res = await runAction(() => repo.reviewSubmission(submissionId, feedback, status as "reviewed" | "completed"), "hw.review");
  if (!res.ok) return res;
  revalidatePath("/teacher/homework");
  return { ...ok(), message: "hw.reviewed" };
}

// ---------------- progress ----------------
export async function upsertProgressAction(_prev: unknown, formData: FormData) {
  const user = await teacherOnly();
  if (!user) return fail("auth.invalid");
  const parsed = z
    .object({
      student_id: z.string().min(1),
      subject: z.string().min(1),
      chapter: z.string().min(1),
      topic: z.string().min(1),
      level: z.enum(["not_started", "learning", "needs_practice", "completed", "mastered"]),
      notes: z.string().max(1000).optional().or(z.literal("")),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("prog.empty");
  const repo = await getRepo();
  const res = await runAction(() => repo.upsertProgress(parsed.data), "prog.empty");
  if (!res.ok) return res;
  revalidatePath("/teacher/progress");
  return ok();
}

// ---------------- tests ----------------
const testSchema = z.object({
  class_id: z.string().optional().or(z.literal("")),
  name: z.string().min(2).max(160),
  subject: z.string().min(1).max(80),
  chapter: z.string().max(160).optional().or(z.literal("")),
  test_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  max_marks: z.coerce.number().gt(0).max(1000),
});

export async function createTestAction(_prev: unknown, formData: FormData) {
  const user = await teacherOnly();
  if (!user) return fail("auth.invalid");
  const parsed = testSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("tests.empty");
  const repo = await getRepo();
  const data: TestInput = { ...parsed.data, class_id: parsed.data.class_id || null, chapter: parsed.data.chapter || null };
  const res = await runAction(() => repo.createTest(data), "tests.empty");
  if (!res.ok) return res;
  revalidatePath("/teacher/tests");
  return ok();
}

export async function saveMarksAction(testId: string, _prev: unknown, formData: FormData) {
  const user = await teacherOnly();
  if (!user) return fail("auth.invalid");
  const entries = [...formData.entries()].filter(([k]) => k.startsWith("marks:"));
  const repo = await getRepo();
  const res = await runAction(async () => {
    const tests = await repo.listTests();
    const test = tests.find((t) => t.id === testId);
    if (!test) throw new Error("tests.marks");
    for (const [key, value] of entries) {
      const studentId = key.slice("marks:".length);
      const raw = String(value).trim();
      const marks = raw === "" ? null : Number(raw);
      if (marks !== null && (Number.isNaN(marks) || marks < 0 || marks > test.max_marks)) throw new Error("tests.marks");
      await repo.setResult(testId, studentId, marks);
    }
  }, "tests.marks");
  if (!res.ok) return res;
  revalidatePath(`/teacher/tests/${testId}`);
  return { ...ok(), message: "common.save" };
}

// ---------------- fees ----------------
const paymentSchema = z.object({
  student_id: z.string().min(1),
  fee_period_id: z.string().optional().or(z.literal("")),
  amount: z.coerce.number().gt(0),
  method: z.enum(["cash", "upi", "other"]),
  paid_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reference: z.string().max(120).optional().or(z.literal("")),
  notes: z.string().max(1000).optional().or(z.literal("")),
});

export async function recordPaymentAction(_prev: unknown, formData: FormData) {
  const user = await teacherOnly();
  if (!user) return fail("auth.invalid");
  const parsed = paymentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("fees.empty");
  const repo = await getRepo();
  const periodId = parsed.data.fee_period_id || null;
  if (!periodId) {
    return fail("Please select an open fee period (generate monthly fees first if none exist)");
  }
  try {
    await repo.recordPayment({
      ...parsed.data,
      fee_period_id: periodId,
      reference: parsed.data.reference || null,
      notes: parsed.data.notes || null,
    });
  } catch (e) {
    return fail(e instanceof Error ? e.message : "fees.empty");
  }
  revalidatePath("/teacher/fees");
  revalidatePath("/teacher");
  revalidatePath("/parent/fees");
  revalidatePath("/parent");
  return { ...ok(), message: "fees.record" };
}

export async function verifyPaymentAction(paymentId: string, approve: boolean, reason?: string) {
  const user = await teacherOnly();
  if (!user) return fail("auth.invalid");
  if (!approve && (!reason || !reason.trim())) {
    return fail("Rejection reason is required");
  }
  const repo = await getRepo();
  try {
    await repo.verifyPayment(paymentId, approve, reason?.trim() || undefined);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "fees.verify");
  }
  revalidatePath("/teacher/fees");
  revalidatePath("/teacher");
  revalidatePath("/parent/fees");
  revalidatePath("/parent");
  return ok();
}

export async function generateFeesAction(month: string) {
  const user = await teacherOnly();
  if (!user) return fail("auth.invalid");
  if (!/^\d{4}-\d{2}$/.test(month)) return fail("fees.empty");
  const repo = await getRepo();
  const res = await runAction(() => repo.generateMonthlyFees(month), "fees.empty");
  if (!res.ok) return res;
  revalidatePath("/teacher/fees");
  return { ...ok(), created: res.value };
}

// ---------------- announcements ----------------
const announcementSchema = z.object({
  title: z.string().min(2).max(200),
  body: z.string().min(2).max(4000),
  kind: z.enum(["general", "holiday", "exam", "cancellation", "fee_reminder", "instruction", "special"]),
  audience: z.enum(["all", "classes", "students"]),
  target_ids: z.string().optional(),
});

export async function createAnnouncementAction(_prev: unknown, formData: FormData) {
  const user = await teacherOnly();
  if (!user) return fail("auth.invalid");
  const parsed = announcementSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("ann.empty");
  const ids = (parsed.data.target_ids ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const repo = await getRepo();
  const res = await runAction(
    () =>
      repo.createAnnouncement({
        title: parsed.data.title,
        body: parsed.data.body,
        kind: parsed.data.kind,
        audience: parsed.data.audience,
        target_class_ids: parsed.data.audience === "classes" ? ids : [],
        target_student_ids: parsed.data.audience === "students" ? ids : [],
      }),
    "ann.empty"
  );
  if (!res.ok) return res;
  revalidatePath("/teacher/announcements");
  return ok();
}

// ---------------- leave ----------------
export async function reviewLeaveAction(leaveId: string, status: "approved" | "rejected", remarks?: string) {
  const user = await teacherOnly();
  if (!user) return fail("auth.invalid");
  const repo = await getRepo();
  const res = await runAction(() => repo.reviewLeave(leaveId, status, remarks), "leave.empty");
  if (!res.ok) return res;
  revalidatePath("/teacher/leave");
  return ok();
}

// ---------------- parent invite ----------------
export async function inviteParentAction(_prev: unknown, formData: FormData) {
  const user = await teacherOnly();
  if (!user) return fail("auth.invalid");
  const parsed = z
    .object({
      full_name: z.string().min(2).max(120),
      email: z.string().email(),
      phone: z.string().max(20).optional().or(z.literal("")),
      student_ids: z.string().min(1),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("parents.empty");
  const repo = await getRepo();
  const res = await runAction(
    () =>
      repo.inviteParent({
        ...parsed.data,
        phone: parsed.data.phone || undefined,
        student_ids: parsed.data.student_ids.split(",").map((s) => s.trim()).filter(Boolean),
      }),
    "parents.empty"
  );
  if (!res.ok) return res;
  revalidatePath("/teacher/parents");
  return { ...ok(), invite_url: res.value.invite_url };
}
