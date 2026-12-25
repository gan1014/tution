import type {
  Announcement,
  AppNotification,
  ActivityLog,
  AttendanceRecord,
  AttendanceSession,
  AttendanceStatus,
  ClassGroup,
  DashboardStats,
  FeePeriod,
  Homework,
  HomeworkStatus,
  HomeworkSubmission,
  LeaveRequest,
  LeaveStatus,
  Lesson,
  Payment,
  PaymentMethod,
  ParentProfile,
  ProgressEntry,
  ProgressLevel,
  Profile,
  SessionUser,
  Student,
  Test,
  TestResult,
  Verification,
} from "@/lib/types";

export interface StudentInput {
  full_name: string;
  standard?: string | null;
  school?: string | null;
  date_of_birth?: string | null;
  admission_date?: string;
  monthly_fee?: number;
  notes?: string | null;
  status?: "active" | "archived";
}

export interface LessonInput {
  class_id?: string | null;
  lesson_date: string;
  subject: string;
  chapter?: string | null;
  topics_taught?: string | null;
  exercises_done?: string | null;
  topics_pending?: string | null;
  next_lesson?: string | null;
  remarks?: string | null;
  individual_remarks?: { student_id: string; remark: string }[];
}

export interface HomeworkInput {
  class_id?: string | null;
  subject: string;
  chapter?: string | null;
  instructions: string;
  due_date: string;
  student_ids?: string[];
  attachments?: { path: string; label: string; type: string }[];
}

export interface TestInput {
  class_id?: string | null;
  name: string;
  subject: string;
  chapter?: string | null;
  test_date: string;
  max_marks: number;
}

export interface PaymentInput {
  student_id: string;
  fee_period_id?: string | null;
  amount: number;
  method: PaymentMethod;
  paid_on: string;
  reference?: string | null;
  notes?: string | null;
  proof_path?: string | null;
  proof_content_type?: string | null;
}

export interface AnnouncementInput {
  title: string;
  body: string;
  kind: Announcement["kind"];
  audience: Announcement["audience"];
  target_class_ids?: string[];
  target_student_ids?: string[];
}

export interface LeaveInput {
  student_id: string;
  start_date: string;
  end_date: string;
  reason: string;
}

export interface AttendanceRow {
  student_id: string;
  status: AttendanceStatus;
  remarks?: string;
}

/** Every screen reads through this contract. Supabase and demo implement it. */
export interface DataRepo {
  // ---- session ----
  getSession(): SessionUser | null;

  // ---- dashboard ----
  getDashboardStats(): Promise<DashboardStats>;
  getRecentActivity(): Promise<ActivityLog[]>;
  getUpcoming(): Promise<{ tests: Test[]; homework: Homework[]; leave: LeaveRequest[] }>;

  // ---- students ----
  listStudents(opts?: { status?: "active" | "archived" | "all"; q?: string; class_id?: string }): Promise<Student[]>;
  getStudent(id: string): Promise<Student | null>;
  createStudent(data: StudentInput): Promise<Student>;
  updateStudent(id: string, data: Partial<StudentInput>): Promise<void>;
  setStudentStatus(id: string, status: "active" | "archived"): Promise<void>;
  linkParent(student_id: string, parent_profile_id: string): Promise<void>;

  // ---- parents ----
  listParents(): Promise<ParentProfile[]>;
  inviteParent(data: { full_name: string; email: string; phone?: string; student_ids: string[] }): Promise<{ invite_url: string }>;
  getMyChildren(): Promise<Student[]>;

  // ---- groups ----
  listClasses(opts?: { include_archived?: boolean }): Promise<ClassGroup[]>;
  createClass(data: { name: string; subjects: string[]; schedule?: string; student_ids?: string[] }): Promise<ClassGroup>;
  updateClass(id: string, data: { name?: string; subjects?: string[]; schedule?: string; student_ids?: string[] }): Promise<void>;
  setClassArchived(id: string, archived: boolean): Promise<void>;
  getClassMembers(class_id: string): Promise<Student[]>;

  // ---- attendance ----
  getAttendance(session_date: string, class_id: string): Promise<{ session: AttendanceSession | null; records: AttendanceRecord[] }>;
  markAttendance(session_date: string, class_id: string, rows: AttendanceRow[]): Promise<void>;
  getMonthAttendance(class_id: string, month: string): Promise<{ student_id: string; present: number; total: number; pct: number }[]>;
  getStudentAttendance(student_id: string, limit?: number): Promise<{ date: string; status: AttendanceStatus }[]>;

  // ---- lessons ----
  listLessons(opts?: { student_id?: string; limit?: number }): Promise<Lesson[]>;
  createLesson(data: LessonInput): Promise<Lesson>;
  deleteLesson(id: string): Promise<void>;

  // ---- homework ----
  listHomework(opts?: { student_id?: string }): Promise<Homework[]>;
  createHomework(data: HomeworkInput): Promise<Homework>;
  listSubmissions(homework_id: string): Promise<HomeworkSubmission[]>;
  getStudentSubmissions(student_id: string): Promise<HomeworkSubmission[]>;
  submitHomework(homework_id: string, student_id: string, files: { path: string; label: string; type: string }[], note?: string): Promise<void>;
  reviewSubmission(submission_id: string, feedback: string, status: Extract<HomeworkStatus, "reviewed" | "completed">): Promise<void>;

  // ---- progress ----
  listProgress(opts?: { student_id?: string }): Promise<ProgressEntry[]>;
  upsertProgress(data: { student_id: string; subject: string; chapter: string; topic: string; level: ProgressLevel; notes?: string }): Promise<void>;

  // ---- tests ----
  listTests(opts?: { student_id?: string }): Promise<Test[]>;
  createTest(data: TestInput): Promise<Test>;
  getResults(test_id: string): Promise<TestResult[]>;
  setResult(test_id: string, student_id: string, marks: number | null): Promise<void>;
  getStudentResults(student_id: string): Promise<{ test: Test; result: TestResult }[]>;

  // ---- fees ----
  listFeePeriods(opts?: { status?: string; student_id?: string }): Promise<FeePeriod[]>;
  generateMonthlyFees(month: string): Promise<number>;
  recordPayment(data: PaymentInput, opts?: { as_parent?: boolean }): Promise<Payment>;
  verifyPayment(payment_id: string, approve: boolean, note?: string): Promise<void>;
  listPayments(opts?: { student_id?: string; verification?: Verification }): Promise<Payment[]>;
  getStudentFeeSummary(student_id: string): Promise<{ periods: FeePeriod[]; payments: Payment[]; total: number; paid: number; balance: number }>;

  // ---- announcements ----
  listAnnouncements(): Promise<Announcement[]>;
  createAnnouncement(data: AnnouncementInput): Promise<Announcement>;

  // ---- leave ----
  listLeave(opts?: { status?: LeaveStatus }): Promise<LeaveRequest[]>;
  createLeave(data: LeaveInput): Promise<LeaveRequest>;
  reviewLeave(id: string, status: Exclude<LeaveStatus, "pending">, remarks?: string): Promise<void>;

  // ---- notifications ----
  listNotifications(): Promise<AppNotification[]>;
  markNotificationRead(id: string): Promise<void>;
}
