/**
 * DEVELOPMENT DEMO STORE — clearly labelled sample data.
 * Used ONLY when Supabase env vars are absent (preview / local dev).
 * Never used in production mode. Not localStorage — server memory.
 */
import type {
  ActivityLog,
  Announcement,
  AppNotification,
  AttendanceRecord,
  AttendanceSession,
  AttendanceStatus,
  ClassGroup,
  FeePeriod,
  Homework,
  HomeworkSubmission,
  LeaveRequest,
  Lesson,
  ParentProfile,
  Payment,
  ProgressEntry,
  Student,
  Test,
  TestResult,
  Workspace,
} from "@/lib/types";

const WS = "ws_demo_0001";

const now = () => new Date().toISOString();
const iso = (d: Date) => d.toISOString().slice(0, 10);
const daysAgo = (n: number) => iso(new Date(Date.now() - n * 86400000));
const daysAhead = (n: number) => iso(new Date(Date.now() + n * 86400000));

function uid(prefix: string, n: number): string {
  return `${prefix}_${String(n).padStart(4, "0")}`;
}

interface DemoStore {
  workspace: Workspace;
  teacher: { id: string; full_name: string; email: string; phone: string };
  parents: {
    id: string;
    full_name: string;
    email: string;
    phone: string;
    child_ids: string[];
  }[];
  students: Student[];
  classes: ClassGroup[];
  enrollments: { class_id: string; student_id: string }[];
  sessions: AttendanceSession[];
  records: AttendanceRecord[];
  lessons: Lesson[];
  homework: Homework[];
  hwAssign: { homework_id: string; student_id: string }[];
  submissions: HomeworkSubmission[];
  progress: ProgressEntry[];
  tests: Test[];
  results: TestResult[];
  feePeriods: FeePeriod[];
  payments: Payment[];
  announcements: Announcement[];
  annTargets: { announcement_id: string; class_id?: string; student_id?: string }[];
  leaves: LeaveRequest[];
  notifications: AppNotification[];
  activity: ActivityLog[];
  invites: { token: string; email: string; name: string; student_ids: string[]; used: boolean }[];
  seq: Record<string, number>;
}

function seed(): DemoStore {
  const students: Student[] = [
    { id: uid("stu", 1), workspace_id: WS, full_name: "Aarathi Ramesh", photo_url: null, standard: "10", school: "St. Mary's Matriculation", date_of_birth: "2011-04-12", admission_date: daysAgo(420), status: "active", monthly_fee: 2500, notes: "Weak in geometry — extra practice given.", created_at: now() },
    { id: uid("stu", 2), workspace_id: WS, full_name: "Divya Sukumar", photo_url: null, standard: "10", school: "DAV School", date_of_birth: "2011-08-03", admission_date: daysAgo(400), status: "active", monthly_fee: 2500, notes: null, created_at: now() },
    { id: uid("stu", 3), workspace_id: WS, full_name: "Kavin Prakash", photo_url: null, standard: "8", school: "Velammal Vidyalaya", date_of_birth: "2013-01-22", admission_date: daysAgo(300), status: "active", monthly_fee: 2000, notes: "Very sincere.", created_at: now() },
    { id: uid("stu", 4), workspace_id: WS, full_name: "Ishita Nair", photo_url: null, standard: "9", school: "Bala Vidya Mandir", date_of_birth: "2012-06-17", admission_date: daysAgo(260), status: "active", monthly_fee: 2200, notes: null, created_at: now() },
    { id: uid("stu", 5), workspace_id: WS, full_name: "Meera Venkat", photo_url: null, standard: "8", school: "St. Mary's Matriculation", date_of_birth: "2013-09-05", admission_date: daysAgo(210), status: "active", monthly_fee: 2000, notes: null, created_at: now() },
    { id: uid("stu", 6), workspace_id: WS, full_name: "Sanjay Kumar", photo_url: null, standard: "9", school: "PSBB School", date_of_birth: "2012-11-30", admission_date: daysAgo(500), status: "active", monthly_fee: 2200, notes: "Travels from Tambaram.", created_at: now() },
    { id: uid("stu", 7), workspace_id: WS, full_name: "Thara Balaji", photo_url: null, standard: "6", school: "Kendriya Vidyalaya", date_of_birth: "2015-03-14", admission_date: daysAgo(150), status: "active", monthly_fee: 1800, notes: null, created_at: now() },
    { id: uid("stu", 8), workspace_id: WS, full_name: "Rohan Das", photo_url: null, standard: "10", school: "DAV School", date_of_birth: "2011-12-01", admission_date: daysAgo(600), status: "archived", monthly_fee: 2500, notes: "Moved to another city.", created_at: now() },
  ];

  const classes: ClassGroup[] = [
    { id: uid("cls", 1), workspace_id: WS, name: "Class 10 — Maths & Science", subjects: ["Mathematics", "Science"], schedule: "Mon · Wed · Fri · 5:00 PM", archived_at: null },
    { id: uid("cls", 2), workspace_id: WS, name: "Class 8 — All subjects", subjects: ["Mathematics", "Science", "English"], schedule: "Tue · Thu · 6:00 PM", archived_at: null },
    { id: uid("cls", 3), workspace_id: WS, name: "Class 9 — Maths", subjects: ["Mathematics"], schedule: "Sat · 10:00 AM", archived_at: null },
  ];

  const enrollments = [
    { class_id: uid("cls", 1), student_id: uid("stu", 1) },
    { class_id: uid("cls", 1), student_id: uid("stu", 2) },
    { class_id: uid("cls", 1), student_id: uid("stu", 8) },
    { class_id: uid("cls", 2), student_id: uid("stu", 3) },
    { class_id: uid("cls", 2), student_id: uid("stu", 5) },
    { class_id: uid("cls", 2), student_id: uid("stu", 7) },
    { class_id: uid("cls", 3), student_id: uid("stu", 4) },
    { class_id: uid("cls", 3), student_id: uid("stu", 6) },
  ];

  // Attendance: build last ~20 weekdays per class
  const sessions: AttendanceSession[] = [];
  const records: AttendanceRecord[] = [];
  let sSeq = 0;
  let rSeq = 0;
  for (let back = 0; back < 24; back++) {
    const d = new Date(Date.now() - back * 86400000);
    const dow = d.getDay();
    if (dow === 0) continue;
    for (const cls of classes) {
      if (cls.id === uid("cls", 1) && ![1, 3, 5].includes(dow)) continue;
      if (cls.id === uid("cls", 2) && ![2, 4].includes(dow)) continue;
      if (cls.id === uid("cls", 3) && dow !== 6) continue;
      const date = iso(d);
      const sid = uid("ses", ++sSeq);
      sessions.push({ id: sid, workspace_id: WS, class_id: cls.id, session_date: date });
      const members = enrollments.filter((e) => e.class_id === cls.id);
      for (const m of members) {
        if (back > 10 && Math.random() < 0.06) continue; // some sessions unmarked historically
        const roll = (sSeq * 7 + m.student_id.charCodeAt(4) * 13 + back * 3) % 100;
        let status: AttendanceStatus = "present";
        if (roll < 7) status = "absent";
        else if (roll < 12) status = "late";
        else if (roll < 15) status = "leave";
        records.push({
          id: uid("rec", ++rSeq),
          session_id: sid,
          student_id: m.student_id,
          status,
          remarks: status === "leave" ? "Informed by parent" : null,
        });
      }
    }
  }

  const lessons: Lesson[] = [
    { id: uid("les", 1), workspace_id: WS, class_id: uid("cls", 1), lesson_date: daysAgo(1), subject: "Mathematics", chapter: "Trigonometry", topics_taught: "Trigonometric ratios, complementary angles", exercises_done: "Exercise 8.2 Q1–Q5", topics_pending: "Heights and distances", next_lesson: "Heights & distances problems", remarks: "Aarathi needs extra help with identities.", class_name: "Class 10 — Maths & Science", individual_remarks: [{ student_id: uid("stu", 1), remark: "Revise identities at home" }] },
    { id: uid("les", 2), workspace_id: WS, class_id: uid("cls", 1), lesson_date: daysAgo(3), subject: "Science", chapter: "Light", topics_taught: "Reflection, refraction, lenses", exercises_done: "Numericals Q1–Q8", topics_pending: "Human eye", next_lesson: "Human eye & defects", remarks: "Group did well in numericals.", class_name: "Class 10 — Maths & Science", individual_remarks: [] },
    { id: uid("les", 3), workspace_id: WS, class_id: uid("cls", 2), lesson_date: daysAgo(2), subject: "Mathematics", chapter: "Exponents", topics_taught: "Laws of exponents, standard form", exercises_done: "Worksheet 1", topics_pending: "Mensuration revision", next_lesson: "Mensuration", remarks: "Kavin finished early — gave bonus problems.", class_name: "Class 8 — All subjects", individual_remarks: [] },
    { id: uid("les", 4), workspace_id: WS, class_id: uid("cls", 3), lesson_date: daysAgo(4), subject: "Mathematics", chapter: "Polynomials", topics_taught: "Zeros of polynomials, remainder theorem", exercises_done: "Exercise 2.1–2.2", topics_pending: "Factorisation", next_lesson: "Factorisation methods", remarks: null, class_name: "Class 9 — Maths", individual_remarks: [] },
  ];

  const homework: Homework[] = [
    { id: uid("hwk", 1), workspace_id: WS, class_id: uid("cls", 1), subject: "Mathematics", chapter: "Trigonometry", instructions: "Solve Exercise 8.3 Q1 to Q10 in the notebook. Show all steps.", due_date: daysAhead(2), attachments: [{ path: "demo/hw-trig-worksheet.pdf", label: "Trig worksheet.pdf", type: "application/pdf" }], class_name: "Class 10 — Maths & Science" },
    { id: uid("hwk", 2), workspace_id: WS, class_id: uid("cls", 2), subject: "Science", chapter: "Crop production", instructions: "Draw and label the nitrogen cycle. Write two lines on each stage.", due_date: daysAhead(1), attachments: [{ path: "demo/hw-cycle.png", label: "Reference image.png", type: "image/png" }], class_name: "Class 8 — All subjects" },
    { id: uid("hwk", 3), workspace_id: WS, class_id: uid("cls", 3), subject: "Mathematics", chapter: "Polynomials", instructions: "Complete the worksheet handed out in class. Attempt Q12–Q18.", due_date: daysAgo(2), attachments: [], class_name: "Class 9 — Maths" },
  ];

  const hwAssign = [
    { homework_id: uid("hwk", 1), student_id: uid("stu", 1) },
    { homework_id: uid("hwk", 1), student_id: uid("stu", 2) },
    { homework_id: uid("hwk", 2), student_id: uid("stu", 3) },
    { homework_id: uid("hwk", 2), student_id: uid("stu", 5) },
    { homework_id: uid("hwk", 2), student_id: uid("stu", 7) },
    { homework_id: uid("hwk", 3), student_id: uid("stu", 4) },
    { homework_id: uid("hwk", 3), student_id: uid("stu", 6) },
  ];

  const submissions: HomeworkSubmission[] = [
    { id: uid("sub", 1), homework_id: uid("hwk", 1), student_id: uid("stu", 2), files: [{ path: "demo/sub1.jpg", label: "Page 1.jpg", type: "image/jpeg" }], note: "Q7 was tricky, attempted anyway.", status: "submitted", feedback: null, submitted_at: now(), reviewed_at: null },
    { id: uid("sub", 2), homework_id: uid("hwk", 3), student_id: uid("stu", 4), files: [{ path: "demo/sub2.jpg", label: "Worksheet.jpg", type: "image/jpeg" }], note: null, status: "reviewed", feedback: "Good attempt. Revise factorisation by tomorrow.", submitted_at: daysAgo(3), reviewed_at: daysAgo(2) },
    { id: uid("sub", 3), homework_id: uid("hwk", 3), student_id: uid("stu", 6), files: [{ path: "demo/sub3.jpg", label: "Scan.jpg", type: "image/jpeg" }], note: null, status: "completed", feedback: "Excellent work, Sanjay!", submitted_at: daysAgo(3), reviewed_at: daysAgo(1) },
  ];

  const progress: ProgressEntry[] = [
    { id: uid("prg", 1), workspace_id: WS, student_id: uid("stu", 1), subject: "Mathematics", chapter: "Trigonometry", topic: "Trigonometric ratios", level: "completed", notes: null, updated_at: now() },
    { id: uid("prg", 2), workspace_id: WS, student_id: uid("stu", 1), subject: "Mathematics", chapter: "Trigonometry", topic: "Heights and distances", level: "needs_practice", notes: "Revisit after class", updated_at: now() },
    { id: uid("prg", 3), workspace_id: WS, student_id: uid("stu", 1), subject: "Science", chapter: "Light", topic: "Lenses", level: "learning", notes: null, updated_at: now() },
    { id: uid("prg", 4), workspace_id: WS, student_id: uid("stu", 2), subject: "Mathematics", chapter: "Trigonometry", topic: "Trigonometric ratios", level: "mastered", notes: null, updated_at: now() },
    { id: uid("prg", 5), workspace_id: WS, student_id: uid("stu", 2), subject: "Science", chapter: "Light", topic: "Human eye", level: "not_started", notes: null, updated_at: now() },
    { id: uid("prg", 6), workspace_id: WS, student_id: uid("stu", 3), subject: "Mathematics", chapter: "Exponents", topic: "Laws of exponents", level: "completed", notes: null, updated_at: now() },
    { id: uid("prg", 7), workspace_id: WS, student_id: uid("stu", 4), subject: "Mathematics", chapter: "Polynomials", topic: "Remainder theorem", level: "learning", notes: null, updated_at: now() },
    { id: uid("prg", 8), workspace_id: WS, student_id: uid("stu", 6), subject: "Mathematics", chapter: "Polynomials", topic: "Factorisation", level: "needs_practice", notes: null, updated_at: now() },
  ];

  const tests: Test[] = [
    { id: uid("tst", 1), workspace_id: WS, class_id: uid("cls", 1), name: "Trigonometry Unit Test", subject: "Mathematics", chapter: "Trigonometry", test_date: daysAgo(9), max_marks: 25 },
    { id: uid("tst", 2), workspace_id: WS, class_id: uid("cls", 1), name: "Light Weekly Test", subject: "Science", chapter: "Light", test_date: daysAgo(4), max_marks: 20 },
    { id: uid("tst", 3), workspace_id: WS, class_id: uid("cls", 2), name: "Exponents Class Test", subject: "Mathematics", chapter: "Exponents", test_date: daysAhead(5), max_marks: 25 },
  ];

  const results: TestResult[] = [
    { id: uid("res", 1), test_id: uid("tst", 1), student_id: uid("stu", 1), marks: 18, remarks: "Good, watch silly mistakes." },
    { id: uid("res", 2), test_id: uid("tst", 1), student_id: uid("stu", 2), marks: 23, remarks: "Excellent." },
    { id: uid("res", 3), test_id: uid("tst", 2), student_id: uid("stu", 1), marks: 14, remarks: null },
    { id: uid("res", 4), test_id: uid("tst", 2), student_id: uid("stu", 2), marks: 19, remarks: null },
  ];

  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const prevMonthStart = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1);
  const prevMonthEnd = new Date(new Date().getFullYear(), new Date().getMonth(), 0);
  const mLabel = monthStart.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  const pLabel = prevMonthStart.toLocaleDateString("en-IN", { month: "long", year: "numeric" });

  const feePeriods: FeePeriod[] = [];
  let fSeq = 0;
  for (const [start, end, label, due] of [
    [iso(prevMonthStart), iso(prevMonthEnd), pLabel, iso(prevMonthStart) + " ".slice(0, 0) + new Date(prevMonthStart.getFullYear(), prevMonthStart.getMonth(), 14).toISOString().slice(0, 10)],
    [iso(monthStart), iso(new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0)), mLabel, iso(new Date(monthStart.getFullYear(), monthStart.getMonth(), 14))],
  ] as [string, string, string, string][]) {
    for (const s of students.filter((x) => x.status === "active")) {
      const paidLastMonth = start === iso(prevMonthStart) ? s.id !== uid("stu", 5) : s.id === uid("stu", 1) || s.id === uid("stu", 3);
      feePeriods.push({
        id: uid("fee", ++fSeq),
        workspace_id: WS,
        student_id: s.id,
        label,
        period_start: start,
        period_end: end,
        amount: s.monthly_fee,
        discount: s.id === uid("stu", 7) ? 200 : 0,
        due_date: due,
        status: start === iso(prevMonthStart) ? (paidLastMonth ? "paid" : "overdue") : paidLastMonth ? "paid" : "pending",
        notes: null,
        student_name: s.full_name,
      });
    }
  }

  const payments: Payment[] = [];
  let pSeq = 0;
  const addPayment = (student_id: string, fee_period_id: string, amount: number, method: Payment["method"], paid_on: string, verification: Payment["verification"], reference?: string) => {
    payments.push({
      id: uid("pay", ++pSeq),
      workspace_id: WS,
      student_id,
      fee_period_id,
      amount,
      method,
      paid_on,
      reference: reference ?? null,
      notes: null,
      verification,
      submitted_by: null,
      verified_by: verification === "verified" ? "tch_demo_0001" : null,
      verified_at: verification === "verified" ? now() : null,
      created_at: now(),
      student_name: students.find((s) => s.id === student_id)?.full_name,
    });
  };
  for (const fp of feePeriods.filter((f) => f.status === "paid" || f.status === "partial")) {
    addPayment(fp.student_id, fp.id, fp.amount - fp.discount, fp.period_start === iso(prevMonthStart) ? "cash" : "upi", fp.period_start === iso(prevMonthStart) ? fp.due_date : daysAgo(6), "verified", fp.period_start === iso(prevMonthStart) ? undefined : `UPI${Math.floor(Math.random() * 9e8 + 1e8)}`);
  }
  // one pending parent claim awaiting verification
  const pendingPeriod = feePeriods.find((f) => f.status === "pending");
  if (pendingPeriod) {
    payments.push({
      id: uid("pay", ++pSeq),
      workspace_id: WS,
      student_id: pendingPeriod.student_id,
      fee_period_id: pendingPeriod.id,
      amount: 1000,
      method: "upi",
      paid_on: daysAgo(1),
      reference: "UPI-DEMO-4821903",
      notes: "Part payment, balance by month end",
      verification: "pending",
      submitted_by: "par_demo_0001",
      verified_by: null,
      verified_at: null,
      created_at: now(),
      student_name: pendingPeriod.student_name,
      proofs: [{ path: "demo/proof.png", label: "payment-proof.png", type: "image/png" }],
    });
  }

  const announcements: Announcement[] = [
    { id: uid("ann", 1), workspace_id: WS, title: "Pongal holiday — Jan 14 to 16", body: "Classes will resume on Friday, January 17. Wishing everyone a wonderful Pongal!", kind: "holiday", audience: "all", created_at: daysAgo(2) },
    { id: uid("ann", 2), workspace_id: WS, title: "Unit test schedule — Trigonometry", body: "Unit test for Class 10 Mathematics (Trigonometry) will be held next week. Revise Exercise 8.1–8.3 thoroughly.", kind: "exam", audience: "classes", created_at: daysAgo(5) },
    { id: uid("ann", 3), workspace_id: WS, title: "December fees reminder", body: "Kindly clear the December fee dues at the earliest. Receipts are issued immediately after payment.", kind: "fee_reminder", audience: "all", created_at: daysAgo(7) },
  ];
  const annTargets = [
    { announcement_id: uid("ann", 2), class_id: uid("cls", 1) },
  ];

  const leaves: LeaveRequest[] = [
    { id: uid("lev", 1), workspace_id: WS, student_id: uid("stu", 3), start_date: daysAhead(2), end_date: daysAhead(3), reason: "Family function out of station.", status: "pending", teacher_remarks: null, submitted_by: "par_demo_0002", created_at: daysAgo(1) },
    { id: uid("lev", 2), workspace_id: WS, student_id: uid("stu", 1), start_date: daysAgo(6), end_date: daysAgo(6), reason: "Medical check-up.", status: "approved", teacher_remarks: "Get well soon!", submitted_by: "par_demo_0001", created_at: daysAgo(7) },
    { id: uid("lev", 3), workspace_id: WS, student_id: uid("stu", 6), start_date: daysAgo(12), end_date: daysAgo(12), reason: "School trip.", status: "rejected", teacher_remarks: "Test scheduled that day — please attend.", submitted_by: "par_demo_0003", created_at: daysAgo(13) },
  ];

  const parents = [
    { id: "par_demo_0001", full_name: "Lakshmi Ramesh", email: "parent1@demo.local", phone: "9840011111", child_ids: [uid("stu", 1)] },
    { id: "par_demo_0002", full_name: "Sujatha Prakash", email: "parent2@demo.local", phone: "9840022222", child_ids: [uid("stu", 3), uid("stu", 5)] },
    { id: "par_demo_0003", full_name: "Vijay Kumar", email: "parent3@demo.local", phone: "9840033333", child_ids: [uid("stu", 4), uid("stu", 6)] },
  ];

  const notifications: AppNotification[] = [
    { id: uid("ntf", 1), workspace_id: WS, profile_id: "par_demo_0001", kind: "homework", title: "New homework assigned", body: "Mathematics — Trigonometry, due soon.", data: {}, read_at: null, created_at: now() },
    { id: uid("ntf", 2), workspace_id: WS, profile_id: "par_demo_0001", kind: "fee", title: "Payment awaiting verification", body: "Your reported payment will be confirmed by the teacher.", data: {}, read_at: null, created_at: daysAgo(1) },
    { id: uid("ntf", 3), workspace_id: WS, profile_id: "tch_demo_0001", kind: "leave", title: "New leave request", body: "Kavin Prakash — 2 days.", data: {}, read_at: null, created_at: daysAgo(1) },
    { id: uid("ntf", 4), workspace_id: WS, profile_id: "tch_demo_0001", kind: "fee", title: "Payment proof submitted", body: "Awaiting your verification.", data: {}, read_at: null, created_at: daysAgo(1) },
  ];

  const activity: ActivityLog[] = [
    { id: uid("act", 1), action: "attendance_marked", entity: "attendance", actor_name: "Teacher", created_at: daysAgo(1) },
    { id: uid("act", 2), action: "homework_created", entity: "homework", actor_name: "Teacher", created_at: daysAgo(1) },
    { id: uid("act", 3), action: "payment_submitted", entity: "payments", actor_name: "Lakshmi Ramesh", created_at: daysAgo(1) },
    { id: uid("act", 4), action: "lesson_recorded", entity: "lessons", actor_name: "Teacher", created_at: daysAgo(2) },
    { id: uid("act", 5), action: "announcement_published", entity: "announcements", actor_name: "Teacher", created_at: daysAgo(2) },
    { id: uid("act", 6), action: "test_created", entity: "tests", actor_name: "Teacher", created_at: daysAgo(4) },
  ];

  return {
    workspace: { id: WS, name: "The Girls Tuition", slug: "the-girls", locale: "en" },
    teacher: { id: "tch_demo_0001", full_name: "Meena Krishnan", email: "teacher@demo.local", phone: "9840000000" },
    parents,
    students,
    classes,
    enrollments,
    sessions,
    records,
    lessons,
    homework,
    hwAssign,
    submissions,
    progress,
    tests,
    results,
    feePeriods,
    payments,
    announcements,
    annTargets,
    leaves,
    notifications,
    activity,
    invites: [],
    seq: { s: sSeq, r: rSeq, f: fSeq, p: pSeq, n: 100 },
  };
}

const g = globalThis as typeof globalThis & { __TG_DEMO__?: DemoStore };

export function getDemoStore(): DemoStore {
  if (!g.__TG_DEMO__) g.__TG_DEMO__ = seed();
  return g.__TG_DEMO__;
}

export function demoNextId(store: DemoStore, prefix: string): string {
  store.seq[prefix] = (store.seq[prefix] ?? 100) + 1;
  return uid(prefix, store.seq[prefix]);
}

export { WS as DEMO_WORKSPACE_ID, uid as demoUid };
