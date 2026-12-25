import "server-only";
import type {
  ActivityLog,
  Announcement,
  AppNotification,
  AttendanceRecord,
  AttendanceSession,
  ClassGroup,
  DashboardStats,
  FeePeriod,
  Homework,
  HomeworkSubmission,
  LeaveRequest,
  Lesson,
  ParentProfile,
  Payment,
  ProgressEntry,
  SessionUser,
  Student,
  Test,
  TestResult,
} from "@/lib/types";
import type {
  AnnouncementInput,
  AttendanceRow,
  DataRepo,
  HomeworkInput,
  LeaveInput,
  LessonInput,
  PaymentInput,
  StudentInput,
  TestInput,
} from "@/lib/data/contract";
import { getDemoStore, demoNextId, DEMO_WORKSPACE_ID } from "@/lib/data/demo-data";
import { pct, todayISO } from "@/lib/utils";

function delay(ms = 120) {
  return new Promise((r) => setTimeout(r, ms));
}

export class DemoRepo implements DataRepo {
  private store = getDemoStore();

  getSession(): SessionUser | null {
    return null; // set by auth layer via cookie, not by repo
  }

  async getDashboardStats(): Promise<DashboardStats> {
    await delay();
    const s = this.store;
    const today = todayISO();
    const active = s.students.filter((x) => x.status === "active");
    const todayRecs = s.records.filter((r) => {
      const ses = s.sessions.find((x) => x.id === r.session_id);
      return ses?.session_date === today;
    });
    const present = todayRecs.filter((r) => r.status === "present").length;
    const absent = todayRecs.filter((r) => r.status === "absent").length;
    const late = todayRecs.filter((r) => r.status === "late").length;
    const verified = s.payments.filter((p) => p.verification === "verified");
    const collected = verified.filter((p) => p.paid_on.startsWith(today.slice(0, 7))).reduce((a, b) => a + b.amount, 0);
    const openPeriods = s.feePeriods.filter((f) => f.status !== "paid");
    const pending = openPeriods.reduce((a, f) => a + (f.amount - f.discount), 0);
    const nowMs = Date.now();
    const homeworkPending = s.hwAssign.filter((a) => {
      const hw = s.homework.find((h) => h.id === a.homework_id);
      if (!hw) return false;
      const sub = s.submissions.find((x) => x.homework_id === a.homework_id && x.student_id === a.student_id);
      return !sub || sub.status === "assigned";
    }).length;
    const upcomingTests = s.tests.filter((t) => new Date(t.test_date).getTime() >= nowMs - 86400000).length;
    const leavePending = s.leaves.filter((l) => l.status === "pending").length;
    const lowAtt = this.lowAttendanceStudents();
    const overdueFees = new Set(openPeriods.filter((f) => f.status === "overdue").map((f) => f.student_id));
    const attention = new Set<string>([...lowAtt, ...overdueFees]);

    return {
      total_students: active.length,
      total_parents: s.parents.length,
      present_today: present,
      absent_today: absent,
      late_today: late,
      attendance_pct: pct(present + late, todayRecs.length),
      fees_collected: collected,
      fees_pending: pending,
      homework_pending: homeworkPending,
      upcoming_tests: upcomingTests,
      leave_pending: leavePending,
      attention_count: attention.size,
    };
  }

  private lowAttendanceStudents(): string[] {
    const s = this.store;
    const byStudent = new Map<string, { p: number; t: number }>();
    for (const r of s.records) {
      const cur = byStudent.get(r.student_id) ?? { p: 0, t: 0 };
      cur.t++;
      if (r.status === "present" || r.status === "late") cur.p++;
      byStudent.set(r.student_id, cur);
    }
    const out: string[] = [];
    for (const [id, v] of byStudent) {
      if (v.t >= 5 && v.p / v.t < 0.7) out.push(id);
    }
    return out;
  }

  async getRecentActivity(): Promise<ActivityLog[]> {
    await delay(60);
    return [...this.store.activity].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 8);
  }

  async getUpcoming() {
    await delay(60);
    const now = Date.now();
    const tests = this.store.tests
      .filter((t) => new Date(t.test_date).getTime() >= now - 86400000)
      .sort((a, b) => a.test_date.localeCompare(b.test_date))
      .slice(0, 4)
      .map((t) => ({ ...t, class_name: this.store.classes.find((c) => c.id === t.class_id)?.name }));
    const homework = this.store.homework
      .filter((h) => new Date(hue(h.due_date)).getTime() >= now - 86400000)
      .sort((a, b) => a.due_date.localeCompare(b.due_date))
      .slice(0, 4)
      .map((h) => ({ ...h, class_name: this.store.classes.find((c) => c.id === h.class_id)?.name }));
    const leave = this.store.leaves.filter((l) => l.status === "pending").slice(0, 4)
      .map((l) => ({ ...l, student_name: this.store.students.find((s) => s.id === l.student_id)?.full_name }));
    return { tests, homework, leave };
  }

  // ---- students ----
  async listStudents(opts?: { status?: "active" | "archived" | "all"; q?: string; class_id?: string }): Promise<Student[]> {
    await delay();
    let list = [...this.store.students];
    const status = opts?.status ?? "active";
    if (status !== "all") list = list.filter((s) => s.status === status);
    if (opts?.q) {
      const q = opts.q.toLowerCase();
      list = list.filter((s) => s.full_name.toLowerCase().includes(q) || (s.standard ?? "").includes(q) || (s.school ?? "").toLowerCase().includes(q));
    }
    if (opts?.class_id) {
      const ids = new Set(this.store.enrollments.filter((e) => e.class_id === opts.class_id).map((e) => e.student_id));
      list = list.filter((s) => ids.has(s.id));
    }
    return list.sort((a, b) => a.full_name.localeCompare(b.full_name));
  }

  async getStudent(id: string): Promise<Student | null> {
    await delay(60);
    return this.store.students.find((s) => s.id === id) ?? null;
  }

  async createStudent(data: StudentInput): Promise<Student> {
    await delay();
    const st: Student = {
      id: demoNextId(this.store, "stu"),
      workspace_id: DEMO_WORKSPACE_ID,
      full_name: data.full_name,
      photo_url: null,
      standard: data.standard ?? null,
      school: data.school ?? null,
      date_of_birth: data.date_of_birth ?? null,
      admission_date: data.admission_date ?? todayISO(),
      status: "active",
      monthly_fee: data.monthly_fee ?? 0,
      notes: data.notes ?? null,
      created_at: new Date().toISOString(),
    };
    this.store.students.push(st);
    this.log("student_created", "students", st.full_name);
    return st;
  }

  async updateStudent(id: string, data: Partial<StudentInput>): Promise<void> {
    await delay();
    const st = this.store.students.find((s) => s.id === id);
    if (!st) throw new Error("Student not found");
    Object.assign(st, data);
    this.log("student_updated", "students", st.full_name);
  }

  async setStudentStatus(id: string, status: "active" | "archived"): Promise<void> {
    await delay();
    const st = this.store.students.find((s) => s.id === id);
    if (st) st.status = status;
    this.log(status === "archived" ? "student_archived" : "student_restored", "students", id);
  }

  async linkParent(student_id: string, parent_profile_id: string): Promise<void> {
    await delay();
    const parent = this.store.parents.find((p) => p.id === parent_profile_id);
    if (parent && !parent.child_ids.includes(student_id)) parent.child_ids.push(student_id);
    this.log("parent_linked", "parent_students", student_id);
  }

  // ---- parents ----
  async listParents(): Promise<ParentProfile[]> {
    await delay();
    return this.store.parents.map((p) => ({
      id: p.id,
      workspace_id: DEMO_WORKSPACE_ID,
      role: "parent" as const,
      full_name: p.full_name,
      phone: p.phone,
      avatar_url: null,
      locale: "en" as const,
      is_active: true,
      children: p.child_ids
        .map((id) => this.store.students.find((s) => s.id === id))
        .filter((s): s is Student => Boolean(s)),
    }));
  }

  async inviteParent(data: { full_name: string; email: string; phone?: string; student_ids: string[] }): Promise<{ invite_url: string }> {
    await delay();
    const id = demoNextId(this.store, "par");
    this.store.parents.push({ id, full_name: data.full_name, email: data.email, phone: data.phone ?? "", child_ids: [...data.student_ids] });
    const token = `demo-invite-${Math.random().toString(36).slice(2, 10)}`;
    this.store.invites.push({ token, email: data.email, name: data.full_name, student_ids: data.student_ids, used: false });
    this.log("parent_invited", "parents", data.email);
    const base = process.env.NEXT_PUBLIC_SITE_URL ?? "";
    return { invite_url: `${base}/accept-invite?token=${token}` };
  }

  async getMyChildren(): Promise<Student[]> {
    await delay();
    // Parent isolation: only children linked to the authenticated demo parent.
    const { getSessionUser } = await import("@/lib/auth/session");
    const user = await getSessionUser();
    if (!user) return [];
    if (user.role === "teacher") {
      return this.store.students.filter((s) => s.status === "active");
    }
    const parent = this.store.parents.find((p) => p.id === user.id);
    if (!parent) return [];
    return parent.child_ids
      .map((id) => this.store.students.find((s) => s.id === id))
      .filter((s): s is Student => Boolean(s) && s!.status === "active");
  }

  // ---- groups ----
  async listClasses(opts?: { include_archived?: boolean }): Promise<ClassGroup[]> {
    await delay(60);
    return this.store.classes
      .filter((c) => opts?.include_archived || !c.archived_at)
      .map((c) => ({
        ...c,
        member_count: this.store.enrollments.filter((e) => e.class_id === c.id).length,
      }));
  }

  async createClass(data: { name: string; subjects: string[]; schedule?: string; student_ids?: string[] }): Promise<ClassGroup> {
    await delay();
    const cls: ClassGroup = {
      id: demoNextId(this.store, "cls"),
      workspace_id: DEMO_WORKSPACE_ID,
      name: data.name,
      subjects: data.subjects,
      schedule: data.schedule ?? null,
      archived_at: null,
    };
    this.store.classes.push(cls);
    for (const sid of data.student_ids ?? []) {
      this.store.enrollments.push({ class_id: cls.id, student_id: sid });
    }
    this.log("group_created", "classes", cls.name);
    return { ...cls, member_count: data.student_ids?.length ?? 0 };
  }

  async updateClass(id: string, data: { name?: string; subjects?: string[]; schedule?: string; student_ids?: string[] }): Promise<void> {
    await delay();
    const cls = this.store.classes.find((c) => c.id === id);
    if (!cls) throw new Error("Group not found");
    if (data.name) cls.name = data.name;
    if (data.subjects) cls.subjects = data.subjects;
    if (data.schedule !== undefined) cls.schedule = data.schedule;
    if (data.student_ids) {
      this.store.enrollments = this.store.enrollments.filter((e) => e.class_id !== id);
      for (const sid of data.student_ids) this.store.enrollments.push({ class_id: id, student_id: sid });
    }
    this.log("group_updated", "classes", cls.name);
  }

  async setClassArchived(id: string, archived: boolean): Promise<void> {
    await delay();
    const cls = this.store.classes.find((c) => c.id === id);
    if (cls) cls.archived_at = archived ? new Date().toISOString() : null;
    this.log(archived ? "group_archived" : "group_restored", "classes", id);
  }

  async getClassMembers(class_id: string): Promise<Student[]> {
    await delay(60);
    const ids = this.store.enrollments.filter((e) => e.class_id === class_id).map((e) => e.student_id);
    return this.store.students.filter((s) => ids.includes(s.id));
  }

  // ---- attendance ----
  async getAttendance(session_date: string, class_id: string): Promise<{ session: AttendanceSession | null; records: AttendanceRecord[] }> {
    await delay();
    const session = this.store.sessions.find((s) => s.session_date === session_date && s.class_id === class_id) ?? null;
    if (!session) return { session: null, records: [] };
    return { session, records: this.store.records.filter((r) => r.session_id === session.id) };
  }

  async markAttendance(session_date: string, class_id: string, rows: AttendanceRow[]): Promise<void> {
    await delay();
    let session = this.store.sessions.find((s) => s.session_date === session_date && s.class_id === class_id);
    if (!session) {
      session = { id: demoNextId(this.store, "ses"), workspace_id: DEMO_WORKSPACE_ID, class_id, session_date };
      this.store.sessions.push(session);
    }
    for (const row of rows) {
      const existing = this.store.records.find((r) => r.session_id === session!.id && r.student_id === row.student_id);
      if (existing) {
        existing.status = row.status;
        existing.remarks = row.remarks ?? existing.remarks;
      } else {
        this.store.records.push({
          id: demoNextId(this.store, "rec"),
          session_id: session.id,
          student_id: row.student_id,
          status: row.status,
          remarks: row.remarks ?? null,
        });
      }
    }
    this.log("attendance_marked", "attendance", `${session_date} · ${class_id}`);
  }

  async getMonthAttendance(class_id: string, month: string): Promise<{ student_id: string; present: number; total: number; pct: number }[]> {
    await delay();
    const sessionIds = this.store.sessions.filter((s) => s.class_id === class_id && s.session_date.startsWith(month)).map((s) => s.id);
    const recs = this.store.records.filter((r) => sessionIds.includes(r.session_id));
    const byStudent = new Map<string, { present: number; total: number }>();
    for (const r of recs) {
      const cur = byStudent.get(r.student_id) ?? { present: 0, total: 0 };
      cur.total++;
      if (r.status === "present" || r.status === "late") cur.present++;
      byStudent.set(r.student_id, cur);
    }
    return [...byStudent.entries()].map(([student_id, v]) => ({
      student_id,
      present: v.present,
      total: v.total,
      pct: Math.round((v.present / v.total) * 1000) / 10,
    }));
  }

  async getStudentAttendance(student_id: string, limit = 30): Promise<{ date: string; status: AttendanceRecord["status"] }[]> {
    await delay();
    const recs = this.store.records.filter((r) => r.student_id === student_id);
    return recs
      .map((r) => ({ date: this.store.sessions.find((s) => s.id === r.session_id)?.session_date ?? "", status: r.status }))
      .filter((x) => x.date)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, limit);
  }

  // ---- lessons ----
  async listLessons(opts?: { student_id?: string; limit?: number }): Promise<Lesson[]> {
    await delay();
    let list = [...this.store.lessons];
    if (opts?.student_id) {
      const sid = opts.student_id;
      list = list.filter((l) => {
        if (l.individual_remarks?.some((x) => x.student_id === sid)) return true;
        if (!l.class_id) return false;
        return this.store.enrollments.some((e) => e.class_id === l.class_id && e.student_id === sid);
      });
    }
    return list
      .sort((a, b) => b.lesson_date.localeCompare(a.lesson_date))
      .slice(0, opts?.limit ?? 100)
      .map((l) => ({ ...l, class_name: l.class_name ?? this.store.classes.find((c) => c.id === l.class_id)?.name ?? undefined }));
  }

  async createLesson(data: LessonInput): Promise<Lesson> {
    await delay();
    const lesson: Lesson = {
      id: demoNextId(this.store, "les"),
      workspace_id: DEMO_WORKSPACE_ID,
      class_id: data.class_id ?? null,
      lesson_date: data.lesson_date,
      subject: data.subject,
      chapter: data.chapter ?? null,
      topics_taught: data.topics_taught ?? null,
      exercises_done: data.exercises_done ?? null,
      topics_pending: data.topics_pending ?? null,
      next_lesson: data.next_lesson ?? null,
      remarks: data.remarks ?? null,
      individual_remarks: data.individual_remarks ?? [],
      class_name: this.store.classes.find((c) => c.id === data.class_id)?.name ?? undefined,
    };
    this.store.lessons.push(lesson);
    this.log("lesson_recorded", "lessons", lesson.subject);
    return lesson;
  }

  async deleteLesson(id: string): Promise<void> {
    await delay();
    this.store.lessons = this.store.lessons.filter((l) => l.id !== id);
    this.log("lesson_deleted", "lessons", id);
  }

  // ---- homework ----
  async listHomework(opts?: { student_id?: string }): Promise<Homework[]> {
    await delay();
    let list = [...this.store.homework];
    if (opts?.student_id) {
      const sid = opts.student_id;
      const ids = new Set(this.store.hwAssign.filter((a) => a.student_id === sid).map((a) => a.homework_id));
      list = list.filter((h) => ids.has(h.id));
    }
    return list
      .sort((a, b) => b.due_date.localeCompare(a.due_date))
      .map((h) => {
        const assigns = this.store.hwAssign.filter((a) => a.homework_id === h.id);
        const subs = this.store.submissions.filter((s) => s.homework_id === h.id);
        return {
          ...h,
          class_name: h.class_name ?? this.store.classes.find((c) => c.id === h.class_id)?.name ?? undefined,
          assigned_count: assigns.length,
          submitted_count: subs.length,
        };
      });
  }

  async createHomework(data: HomeworkInput): Promise<Homework> {
    await delay();
    const hw: Homework = {
      id: demoNextId(this.store, "hwk"),
      workspace_id: DEMO_WORKSPACE_ID,
      class_id: data.class_id ?? null,
      subject: data.subject,
      chapter: data.chapter ?? null,
      instructions: data.instructions,
      due_date: data.due_date,
      attachments: data.attachments ?? [],
      class_name: this.store.classes.find((c) => c.id === data.class_id)?.name ?? undefined,
    };
    this.store.homework.push(hw);
    let targets = data.student_ids ?? [];
    if (!targets.length && data.class_id) {
      targets = this.store.enrollments.filter((e) => e.class_id === data.class_id).map((e) => e.student_id);
    }
    for (const sid of targets) this.store.hwAssign.push({ homework_id: hw.id, student_id: sid });
    this.log("homework_created", "homework", hw.subject);
    return { ...hw, assigned_count: targets.length, submitted_count: 0 };
  }

  async listSubmissions(homework_id: string): Promise<HomeworkSubmission[]> {
    await delay();
    return this.store.submissions
      .filter((s) => s.homework_id === homework_id)
      .map((s) => ({ ...s }))
      .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at));
  }

  async getStudentSubmissions(student_id: string): Promise<HomeworkSubmission[]> {
    await delay();
    return this.store.submissions
      .filter((s) => s.student_id === student_id)
      .map((s) => ({ ...s }))
      .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at));
  }

  async submitHomework(homework_id: string, student_id: string, files: { path: string; label: string; type: string }[], note?: string): Promise<void> {
    await delay();
    const existing = this.store.submissions.find((s) => s.homework_id === homework_id && s.student_id === student_id);
    if (existing) {
      existing.files.push(...files);
      existing.status = "submitted";
      existing.submitted_at = new Date().toISOString();
      if (note) existing.note = note;
    } else {
      this.store.submissions.push({
        id: demoNextId(this.store, "sub"),
        homework_id,
        student_id,
        files,
        note: note ?? null,
        status: "submitted",
        feedback: null,
        submitted_at: new Date().toISOString(),
        reviewed_at: null,
      });
    }
    this.log("homework_submitted", "homework_submissions", homework_id);
  }

  async reviewSubmission(submission_id: string, feedback: string, status: "reviewed" | "completed"): Promise<void> {
    await delay();
    const sub = this.store.submissions.find((s) => s.id === submission_id);
    if (!sub) throw new Error("Submission not found");
    sub.feedback = feedback;
    sub.status = status;
    sub.reviewed_at = new Date().toISOString();
    this.log("homework_reviewed", "homework_submissions", submission_id);
  }

  // ---- progress ----
  async listProgress(opts?: { student_id?: string }): Promise<ProgressEntry[]> {
    await delay();
    let list = [...this.store.progress];
    if (opts?.student_id) list = list.filter((p) => p.student_id === opts.student_id);
    return list;
  }

  async upsertProgress(data: { student_id: string; subject: string; chapter: string; topic: string; level: ProgressEntry["level"]; notes?: string }): Promise<void> {
    await delay();
    const existing = this.store.progress.find(
      (p) => p.student_id === data.student_id && p.subject === data.subject && p.chapter === data.chapter && p.topic === data.topic
    );
    if (existing) {
      existing.level = data.level;
      existing.notes = data.notes ?? existing.notes;
      existing.updated_at = new Date().toISOString();
    } else {
      this.store.progress.push({
        id: demoNextId(this.store, "prg"),
        workspace_id: DEMO_WORKSPACE_ID,
        student_id: data.student_id,
        subject: data.subject,
        chapter: data.chapter,
        topic: data.topic,
        level: data.level,
        notes: data.notes ?? null,
        updated_at: new Date().toISOString(),
      });
    }
    this.log("progress_updated", "academic_progress", data.topic);
  }

  // ---- tests ----
  async listTests(opts?: { student_id?: string }): Promise<Test[]> {
    await delay();
    let list = [...this.store.tests];
    if (opts?.student_id) {
      const withResults = new Set(this.store.results.filter((r) => r.student_id === opts.student_id).map((r) => r.test_id));
      // show tests of classes the student is in + tests with results
      const classIds = new Set(this.store.enrollments.filter((e) => e.student_id === opts.student_id).map((e) => e.class_id));
      list = list.filter((t) => withResults.has(t.id) || (t.class_id && classIds.has(t.class_id)));
    }
    return list
      .sort((a, b) => b.test_date.localeCompare(a.test_date))
      .map((t) => ({ ...t, class_name: this.store.classes.find((c) => c.id === t.class_id)?.name ?? undefined }));
  }

  async createTest(data: TestInput): Promise<Test> {
    await delay();
    const t: Test = {
      id: demoNextId(this.store, "tst"),
      workspace_id: DEMO_WORKSPACE_ID,
      class_id: data.class_id ?? null,
      name: data.name,
      subject: data.subject,
      chapter: data.chapter ?? null,
      test_date: data.test_date,
      max_marks: data.max_marks,
    };
    this.store.tests.push(t);
    this.log("test_created", "tests", t.name);
    return t;
  }

  async getResults(test_id: string): Promise<TestResult[]> {
    await delay();
    return this.store.results.filter((r) => r.test_id === test_id);
  }

  async setResult(test_id: string, student_id: string, marks: number | null): Promise<void> {
    await delay();
    const existing = this.store.results.find((r) => r.test_id === test_id && r.student_id === student_id);
    if (existing) existing.marks = marks;
    else
      this.store.results.push({
        id: demoNextId(this.store, "res"),
        test_id,
        student_id,
        marks,
        remarks: null,
      });
    this.log("marks_entered", "test_results", test_id);
  }

  async getStudentResults(student_id: string): Promise<{ test: Test; result: TestResult }[]> {
    await delay();
    const results = this.store.results.filter((r) => r.student_id === student_id);
    return results
      .map((r) => {
        const test = this.store.tests.find((t) => t.id === r.test_id);
        return test ? { test, result: r } : null;
      })
      .filter((x): x is { test: Test; result: TestResult } => x !== null)
      .sort((a, b) => b.test.test_date.localeCompare(a.test.test_date));
  }

  // ---- fees ----
  async listFeePeriods(opts?: { status?: string; student_id?: string }): Promise<FeePeriod[]> {
    await delay();
    let list = [...this.store.feePeriods];
    if (opts?.status && opts.status !== "all") list = list.filter((f) => f.status === opts.status);
    if (opts?.student_id) list = list.filter((f) => f.student_id === opts.student_id);
    return list.map((f) => {
      const paid = this.store.payments
        .filter((p) => p.fee_period_id === f.id && p.verification === "verified")
        .reduce((a, b) => a + b.amount, 0);
      return { ...f, paid_amount: paid, balance: Math.max(0, f.amount - f.discount - paid) };
    });
  }

  async generateMonthlyFees(month: string): Promise<number> {
    await delay();
    const start = `${month}-01`;
    const d = new Date(month + "-01T00:00:00");
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().slice(0, 10);
    const due = new Date(d.getFullYear(), d.getMonth(), 14).toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
    let created = 0;
    for (const s of this.store.students.filter((x) => x.status === "active" && x.monthly_fee > 0)) {
      const exists = this.store.feePeriods.find((f) => f.student_id === s.id && f.period_start === start);
      if (exists) continue;
      this.store.feePeriods.push({
        id: demoNextId(this.store, "fee"),
        workspace_id: DEMO_WORKSPACE_ID,
        student_id: s.id,
        label,
        period_start: start,
        period_end: end,
        amount: s.monthly_fee,
        discount: 0,
        due_date: due,
        status: new Date(due).getTime() < Date.now() ? "overdue" : "pending",
        notes: null,
        student_name: s.full_name,
      });
      created++;
    }
    if (created) this.log("fees_generated", "fee_periods", label);
    return created;
  }

  async recordPayment(data: PaymentInput, opts?: { as_parent?: boolean }): Promise<Payment> {
    await delay();
    const payment: Payment = {
      id: demoNextId(this.store, "pay"),
      workspace_id: DEMO_WORKSPACE_ID,
      student_id: data.student_id,
      fee_period_id: data.fee_period_id ?? null,
      amount: data.amount,
      method: data.method,
      paid_on: data.paid_on,
      reference: data.reference ?? null,
      notes: data.notes ?? null,
      // Parent submissions ALWAYS start pending; teacher entries are verified directly.
      verification: opts?.as_parent ? "pending" : "verified",
      submitted_by: opts?.as_parent ? "par_demo_0001" : "tch_demo_0001",
      verified_by: opts?.as_parent ? null : "tch_demo_0001",
      verified_at: opts?.as_parent ? null : new Date().toISOString(),
      created_at: new Date().toISOString(),
      student_name: this.store.students.find((s) => s.id === data.student_id)?.full_name,
      proofs: data.proof_path ? [{ path: data.proof_path, label: "proof", type: "image/png" }] : undefined,
    };
    this.store.payments.push(payment);
    if (!opts?.as_parent && payment.fee_period_id) this.recomputePeriod(payment.fee_period_id);
    this.log(opts?.as_parent ? "payment_submitted" : "payment_recorded", "payments", payment.student_name ?? "");
    return payment;
  }

  async verifyPayment(payment_id: string, approve: boolean, note?: string): Promise<void> {
    await delay();
    const p = this.store.payments.find((x) => x.id === payment_id);
    if (!p) throw new Error("Payment not found");
    if (p.verification !== "pending") throw new Error("Payment already processed");
    p.verification = approve ? "verified" : "rejected";
    p.verified_by = "tch_demo_0001";
    p.verified_at = new Date().toISOString();
    if (note) p.notes = note;
    if (approve && p.fee_period_id) this.recomputePeriod(p.fee_period_id);
    this.log("payment_verified", "payments", payment_id);
  }

  private recomputePeriod(periodId: string) {
    const fp = this.store.feePeriods.find((f) => f.id === periodId);
    if (!fp) return;
    const paid = this.store.payments.filter((p) => p.fee_period_id === periodId && p.verification === "verified").reduce((a, b) => a + b.amount, 0);
    const target = fp.amount - fp.discount;
    fp.status = paid >= target ? "paid" : paid > 0 ? "partial" : new Date(fp.due_date).getTime() < Date.now() ? "overdue" : "pending";
  }

  async listPayments(opts?: { student_id?: string; verification?: Payment["verification"] }): Promise<Payment[]> {
    await delay();
    let list = [...this.store.payments];
    if (opts?.student_id) list = list.filter((p) => p.student_id === opts.student_id);
    if (opts?.verification) list = list.filter((p) => p.verification === opts.verification);
    return list.sort((a, b) => b.paid_on.localeCompare(a.paid_on));
  }

  async getStudentFeeSummary(student_id: string) {
    await delay();
    const periods = (await this.listFeePeriods({ student_id }));
    const payments = (await this.listPayments({ student_id })).filter((p) => p.verification === "verified");
    const total = periods.reduce((a, f) => a + f.amount - f.discount, 0);
    const paid = payments.reduce((a, p) => a + p.amount, 0);
    return { periods, payments, total, paid, balance: Math.max(0, total - paid) };
  }

  // ---- announcements ----
  async listAnnouncements(): Promise<Announcement[]> {
    await delay();
    return [...this.store.announcements]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((a) => ({
        ...a,
        target_class_ids: this.store.annTargets.filter((t) => t.announcement_id === a.id && t.class_id).map((t) => t.class_id!),
        target_student_ids: this.store.annTargets.filter((t) => t.announcement_id === a.id && t.student_id).map((t) => t.student_id!),
      }));
  }

  async createAnnouncement(data: AnnouncementInput): Promise<Announcement> {
    await delay();
    const ann: Announcement = {
      id: demoNextId(this.store, "ann"),
      workspace_id: DEMO_WORKSPACE_ID,
      title: data.title,
      body: data.body,
      kind: data.kind,
      audience: data.audience,
      created_at: new Date().toISOString(),
    };
    this.store.announcements.push(ann);
    for (const cid of data.target_class_ids ?? []) this.store.annTargets.push({ announcement_id: ann.id, class_id: cid });
    for (const sid of data.target_student_ids ?? []) this.store.annTargets.push({ announcement_id: ann.id, student_id: sid });
    this.log("announcement_published", "announcements", ann.title);
    return ann;
  }

  // ---- leave ----
  async listLeave(opts?: { status?: LeaveRequest["status"] }): Promise<LeaveRequest[]> {
    await delay();
    let list = [...this.store.leaves];
    if (opts?.status) list = list.filter((l) => l.status === opts.status);
    return list
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((l) => ({ ...l, student_name: this.store.students.find((s) => s.id === l.student_id)?.full_name }));
  }

  async createLeave(data: LeaveInput): Promise<LeaveRequest> {
    await delay();
    if (new Date(data.end_date) < new Date(data.start_date)) throw new Error("End date must be after start date");
    const conflict = this.store.leaves.find(
      (l) => l.student_id === data.student_id && l.status === "pending" && !(l.end_date < data.start_date || l.start_date > data.end_date)
    );
    if (conflict) throw new Error("An overlapping pending request already exists");
    const req: LeaveRequest = {
      id: demoNextId(this.store, "lev"),
      workspace_id: DEMO_WORKSPACE_ID,
      student_id: data.student_id,
      start_date: data.start_date,
      end_date: data.end_date,
      reason: data.reason,
      status: "pending",
      teacher_remarks: null,
      submitted_by: "par_demo_0001",
      created_at: new Date().toISOString(),
      student_name: this.store.students.find((s) => s.id === data.student_id)?.full_name,
    };
    this.store.leaves.push(req);
    this.log("leave_requested", "leave_requests", req.student_name ?? "");
    return req;
  }

  async reviewLeave(id: string, status: "approved" | "rejected", remarks?: string): Promise<void> {
    await delay();
    const l = this.store.leaves.find((x) => x.id === id);
    if (!l) throw new Error("Request not found");
    l.status = status;
    l.teacher_remarks = remarks ?? null;
    this.log(`leave_${status}`, "leave_requests", id);
  }

  // ---- notifications ----
  async listNotifications(): Promise<AppNotification[]> {
    await delay(40);
    return [...this.store.notifications].sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async markNotificationRead(id: string): Promise<void> {
    const n = this.store.notifications.find((x) => x.id === id);
    if (n) n.read_at = new Date().toISOString();
  }

  private log(action: string, entity: string, detail: string) {
    this.store.activity.unshift({
      id: demoNextId(this.store, "act"),
      action,
      entity,
      actor_name: "Teacher",
      created_at: new Date().toISOString(),
    });
    if (this.store.activity.length > 60) this.store.activity.length = 60;
  }
}

function hue(d: string) {
  return d;
}
