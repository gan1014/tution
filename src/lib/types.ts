/** THE GIRLS — shared domain types (mirror the PostgreSQL schema). */

export type Role = "teacher" | "parent";
export type Locale = "en" | "ta";

export type AttendanceStatus = "present" | "absent" | "late" | "leave";
export type ProgressLevel =
  | "not_started"
  | "learning"
  | "needs_practice"
  | "completed"
  | "mastered";
export type HomeworkStatus =
  | "assigned"
  | "submitted"
  | "reviewed"
  | "completed"
  | "overdue";
export type FeeStatus = "paid" | "partial" | "pending" | "overdue";
export type PaymentMethod = "cash" | "upi" | "other";
export type Verification = "pending" | "verified" | "rejected";
export type LeaveStatus = "pending" | "approved" | "rejected";
export type AnnouncementKind =
  | "general"
  | "holiday"
  | "exam"
  | "cancellation"
  | "fee_reminder"
  | "instruction"
  | "special";
export type AudienceKind = "all" | "classes" | "students";
export type StudentStatus = "active" | "archived";
export type NotificationKind =
  | "announcement"
  | "homework"
  | "fee"
  | "leave"
  | "test"
  | "system";

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  locale: Locale;
}

export interface Profile {
  id: string;
  workspace_id: string;
  role: Role;
  full_name: string;
  email?: string | null;
  phone: string | null;
  avatar_url: string | null;
  locale: Locale;
  is_active: boolean;
}

export interface Student {
  id: string;
  workspace_id: string;
  full_name: string;
  photo_url: string | null;
  standard: string | null;
  school: string | null;
  date_of_birth: string | null;
  admission_date: string;
  status: StudentStatus;
  monthly_fee: number;
  notes: string | null;
  created_at: string;
}

export interface ParentLink {
  parent_id: string;
  student_id: string;
  relationship: string;
}

export interface ParentProfile extends Profile {
  children: Student[];
}

export interface ClassGroup {
  id: string;
  workspace_id: string;
  name: string;
  subjects: string[];
  schedule: string | null;
  archived_at: string | null;
  member_count?: number;
}

export interface AttendanceSession {
  id: string;
  workspace_id: string;
  class_id: string;
  session_date: string;
}

export interface AttendanceRecord {
  id: string;
  session_id: string;
  student_id: string;
  status: AttendanceStatus;
  remarks: string | null;
}

export interface Lesson {
  id: string;
  workspace_id: string;
  class_id: string | null;
  lesson_date: string;
  subject: string;
  chapter: string | null;
  topics_taught: string | null;
  exercises_done: string | null;
  topics_pending: string | null;
  next_lesson: string | null;
  remarks: string | null;
  class_name?: string;
  individual_remarks?: { student_id: string; remark: string }[];
}

export interface FileRef {
  path: string;
  label: string;
  type: string;
  size?: number;
}

export interface Homework {
  id: string;
  workspace_id: string;
  class_id: string | null;
  subject: string;
  chapter: string | null;
  instructions: string;
  due_date: string;
  attachments: FileRef[];
  class_name?: string;
  assigned_count?: number;
  submitted_count?: number;
}

export interface HomeworkAssignment {
  homework_id: string;
  student_id: string;
  status: HomeworkStatus;
}

export interface HomeworkSubmission {
  id: string;
  homework_id: string;
  student_id: string;
  files: FileRef[];
  note: string | null;
  status: HomeworkStatus;
  feedback: string | null;
  submitted_at: string;
  reviewed_at: string | null;
}

export interface ProgressEntry {
  id: string;
  workspace_id: string;
  student_id: string;
  subject: string;
  chapter: string;
  topic: string;
  level: ProgressLevel;
  notes: string | null;
  updated_at: string;
}

export interface Test {
  id: string;
  workspace_id: string;
  class_id: string | null;
  name: string;
  subject: string;
  chapter: string | null;
  test_date: string;
  max_marks: number;
  class_name?: string;
}

export interface TestResult {
  id: string;
  test_id: string;
  student_id: string;
  marks: number | null;
  remarks: string | null;
}

export interface FeePeriod {
  id: string;
  workspace_id: string;
  student_id: string;
  label: string;
  period_start: string;
  period_end: string;
  amount: number;
  discount: number;
  due_date: string;
  status: FeeStatus;
  notes: string | null;
  student_name?: string;
  paid_amount?: number;
  balance?: number;
}

export interface Payment {
  id: string;
  workspace_id: string;
  student_id: string;
  fee_period_id: string | null;
  amount: number;
  method: PaymentMethod;
  paid_on: string;
  reference: string | null;
  notes: string | null;
  verification: Verification;
  submitted_by: string | null;
  verified_by: string | null;
  verified_at: string | null;
  created_at: string;
  student_name?: string;
  proofs?: FileRef[];
}

export interface Announcement {
  id: string;
  workspace_id: string;
  title: string;
  body: string;
  kind: AnnouncementKind;
  audience: AudienceKind;
  created_at: string;
  target_class_ids?: string[];
  target_student_ids?: string[];
}

export interface LeaveRequest {
  id: string;
  workspace_id: string;
  student_id: string;
  start_date: string;
  end_date: string;
  reason: string;
  status: LeaveStatus;
  teacher_remarks: string | null;
  submitted_by: string | null;
  created_at: string;
  student_name?: string;
}

export interface AppNotification {
  id: string;
  workspace_id: string;
  profile_id: string;
  kind: NotificationKind;
  title: string;
  body: string | null;
  data: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  action: string;
  entity: string;
  actor_name?: string;
  created_at: string;
}

/** Dashboard aggregates — every figure comes from the data layer. */
export interface DashboardStats {
  total_students: number;
  total_parents: number;
  present_today: number;
  absent_today: number;
  late_today: number;
  attendance_pct: number | null;
  fees_collected: number;
  fees_pending: number;
  homework_pending: number;
  upcoming_tests: number;
  leave_pending: number;
  attention_count: number;
}

export interface SessionUser {
  id: string;
  role: Role;
  full_name: string;
  workspace_id: string;
  locale: Locale;
  phone?: string | null;
  demo?: boolean;
}
