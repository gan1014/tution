-- THE GIRLS — database schema (PostgreSQL / Supabase)
-- Migration 001: tables, constraints, indexes, triggers.
-- All tables are workspace-scoped and use the tuition_ prefix.

-- ============================================================
-- ENUMS
-- ============================================================
do $$ begin
  create type user_role as enum ('teacher', 'parent');
exception when duplicate_object then null; end $$;
do $$ begin
  create type attendance_status as enum ('present', 'absent', 'late', 'leave');
exception when duplicate_object then null; end $$;
do $$ begin
  create type progress_level as enum ('not_started', 'learning', 'needs_practice', 'completed', 'mastered');
exception when duplicate_object then null; end $$;
do $$ begin
  create type homework_status as enum ('assigned', 'submitted', 'reviewed', 'completed', 'overdue');
exception when duplicate_object then null; end $$;
do $$ begin
  create type fee_status as enum ('paid', 'partial', 'pending', 'overdue');
exception when duplicate_object then null; end $$;
do $$ begin
  create type payment_method as enum ('cash', 'upi', 'other');
exception when duplicate_object then null; end $$;
do $$ begin
  create type verification_status as enum ('pending', 'verified', 'rejected');
exception when duplicate_object then null; end $$;
do $$ begin
  create type leave_status as enum ('pending', 'approved', 'rejected');
exception when duplicate_object then null; end $$;
do $$ begin
  create type announcement_kind as enum ('general', 'holiday', 'exam', 'cancellation', 'fee_reminder', 'instruction', 'special');
exception when duplicate_object then null; end $$;
do $$ begin
  create type audience_kind as enum ('all', 'classes', 'students');
exception when duplicate_object then null; end $$;
do $$ begin
  create type student_status as enum ('active', 'archived');
exception when duplicate_object then null; end $$;
do $$ begin
  create type notification_kind as enum ('announcement', 'homework', 'fee', 'leave', 'test', 'system');
exception when duplicate_object then null; end $$;

-- ============================================================
-- CORE: workspace + identity
-- ============================================================
create table tuition_workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  locale text not null default 'en' check (locale in ('en','ta')),
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Mirrors auth.users: one row per authenticated account.
create table tuition_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  workspace_id uuid not null references tuition_workspaces(id) on delete restrict,
  role user_role not null,
  full_name text not null,
  phone text,
  avatar_url text,
  locale text not null default 'en' check (locale in ('en','ta')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_tuition_profiles_workspace on tuition_profiles(workspace_id);
create index idx_tuition_profiles_role on tuition_profiles(workspace_id, role);

create table tuition_teachers (
  id uuid primary key references tuition_profiles(id) on delete cascade,
  workspace_id uuid not null references tuition_workspaces(id) on delete restrict,
  designation text default 'Teacher',
  bio text,
  created_at timestamptz not null default now()
);

create table tuition_parents (
  id uuid primary key references tuition_profiles(id) on delete cascade,
  workspace_id uuid not null references tuition_workspaces(id) on delete restrict,
  primary_contact boolean not null default true,
  created_at timestamptz not null default now()
);

-- ============================================================
-- STUDENTS & GROUPS
-- ============================================================
create table tuition_students (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references tuition_workspaces(id) on delete restrict,
  full_name text not null,
  photo_url text,
  standard text,
  school text,
  date_of_birth date,
  admission_date date not null default current_date,
  status student_status not null default 'active',
  monthly_fee numeric(10,2) not null default 0 check (monthly_fee >= 0),
  notes text,
  created_by uuid references tuition_profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_tuition_students_workspace on tuition_students(workspace_id, status);
create index idx_tuition_students_name on tuition_students(workspace_id, full_name);

create table tuition_parent_students (
  parent_id uuid not null references tuition_parents(id) on delete cascade,
  student_id uuid not null references tuition_students(id) on delete cascade,
  relationship text default 'Parent',
  created_at timestamptz not null default now(),
  primary key (parent_id, student_id)
);
create index idx_tuition_parent_students_student on tuition_parent_students(student_id);

create table tuition_classes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references tuition_workspaces(id) on delete restrict,
  name text not null,
  subjects text[] not null default '{}',
  schedule text,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_tuition_classes_workspace on tuition_classes(workspace_id) where archived_at is null;

create table tuition_class_enrollments (
  class_id uuid not null references tuition_classes(id) on delete cascade,
  student_id uuid not null references tuition_students(id) on delete cascade,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (class_id, student_id)
);
create index idx_tuition_enrollments_student on tuition_class_enrollments(student_id) where archived_at is null;

-- ============================================================
-- ATTENDANCE
-- ============================================================
create table tuition_attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references tuition_workspaces(id) on delete restrict,
  class_id uuid not null references tuition_classes(id) on delete cascade,
  session_date date not null,
  created_by uuid references tuition_profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (class_id, session_date)
);
create index idx_tuition_att_sessions_date on tuition_attendance_sessions(workspace_id, session_date);

create table tuition_attendance_records (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references tuition_attendance_sessions(id) on delete cascade,
  student_id uuid not null references tuition_students(id) on delete cascade,
  status attendance_status not null,
  remarks text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, student_id)
);
create index idx_tuition_att_records_student on tuition_attendance_records(student_id);

-- ============================================================
-- LESSONS
-- ============================================================
create table tuition_lessons (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references tuition_workspaces(id) on delete restrict,
  class_id uuid references tuition_classes(id) on delete set null,
  lesson_date date not null,
  subject text not null,
  chapter text,
  topics_taught text,
  exercises_done text,
  topics_pending text,
  next_lesson text,
  remarks text,
  created_by uuid references tuition_profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_tuition_lessons_workspace_date on tuition_lessons(workspace_id, lesson_date desc);

-- optional per-student remarks on a shared lesson
create table tuition_lesson_students (
  lesson_id uuid not null references tuition_lessons(id) on delete cascade,
  student_id uuid not null references tuition_students(id) on delete cascade,
  remark text,
  primary key (lesson_id, student_id)
);

-- ============================================================
-- HOMEWORK
-- ============================================================
create table tuition_homework (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references tuition_workspaces(id) on delete restrict,
  class_id uuid references tuition_classes(id) on delete set null,
  subject text not null,
  chapter text,
  instructions text not null,
  due_date date not null,
  attachments jsonb not null default '[]'::jsonb, -- [{path,label,type}]
  created_by uuid references tuition_profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_tuition_homework_workspace_due on tuition_homework(workspace_id, due_date desc);

-- which students the homework is assigned to
create table tuition_homework_assignments (
  homework_id uuid not null references tuition_homework(id) on delete cascade,
  student_id uuid not null references tuition_students(id) on delete cascade,
  status homework_status not null default 'assigned',
  primary key (homework_id, student_id)
);
create index idx_tuition_hw_assign_student on tuition_homework_assignments(student_id);

create table tuition_homework_submissions (
  id uuid primary key default gen_random_uuid(),
  homework_id uuid not null references tuition_homework(id) on delete cascade,
  student_id uuid not null references tuition_students(id) on delete cascade,
  files jsonb not null default '[]'::jsonb, -- [{path,label,type,size}]
  note text,
  status homework_status not null default 'submitted',
  feedback text,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references tuition_profiles(id),
  unique (homework_id, student_id)
);
create index idx_tuition_hw_sub_student on tuition_homework_submissions(student_id);

-- ============================================================
-- ACADEMIC PROGRESS
-- ============================================================
create table tuition_academic_progress (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references tuition_workspaces(id) on delete restrict,
  student_id uuid not null references tuition_students(id) on delete cascade,
  subject text not null,
  chapter text not null,
  topic text not null,
  level progress_level not null default 'not_started',
  notes text,
  updated_by uuid references tuition_profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, subject, chapter, topic)
);
create index idx_tuition_progress_student on tuition_academic_progress(student_id, subject);

-- ============================================================
-- TESTS
-- ============================================================
create table tuition_tests (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references tuition_workspaces(id) on delete restrict,
  class_id uuid references tuition_classes(id) on delete set null,
  name text not null,
  subject text not null,
  chapter text,
  test_date date not null,
  max_marks numeric(6,2) not null check (max_marks > 0),
  created_by uuid references tuition_profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_tuition_tests_workspace_date on tuition_tests(workspace_id, test_date desc);

create table tuition_test_results (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references tuition_tests(id) on delete cascade,
  student_id uuid not null references tuition_students(id) on delete cascade,
  marks numeric(6,2) check (marks >= 0),
  remarks text,
  updated_at timestamptz not null default now(),
  unique (test_id, student_id)
);
create index idx_tuition_results_student on tuition_test_results(student_id);

-- ============================================================
-- FEES
-- ============================================================
-- A fee period = one payable unit (e.g. "December 2026") for one student.
create table tuition_fee_periods (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references tuition_workspaces(id) on delete restrict,
  student_id uuid not null references tuition_students(id) on delete cascade,
  label text not null,              -- e.g. "December 2026"
  period_start date not null,
  period_end date not null,
  amount numeric(10,2) not null check (amount >= 0),
  discount numeric(10,2) not null default 0 check (discount >= 0),
  due_date date not null,
  status fee_status not null default 'pending',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, period_start, period_end)
);
create index idx_tuition_fee_periods_student on tuition_fee_periods(student_id, due_date);
create index idx_tuition_fee_periods_status on tuition_fee_periods(workspace_id, status);

-- Payments are ALWAYS teacher-verified before affecting balances.
create table tuition_payments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references tuition_workspaces(id) on delete restrict,
  student_id uuid not null references tuition_students(id) on delete cascade,
  fee_period_id uuid references tuition_fee_periods(id) on delete set null,
  amount numeric(10,2) not null check (amount > 0),
  method payment_method not null default 'cash',
  paid_on date not null default current_date,
  reference text,
  notes text,
  verification verification_status not null default 'pending',
  submitted_by uuid references tuition_profiles(id),
  verified_by uuid references tuition_profiles(id),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_tuition_payments_student on tuition_payments(student_id, paid_on desc);
create index idx_tuition_payments_verify on tuition_payments(workspace_id, verification);

create table tuition_payment_proofs (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references tuition_payments(id) on delete cascade,
  storage_path text not null,
  content_type text,
  uploaded_by uuid references tuition_profiles(id),
  created_at timestamptz not null default now()
);

-- ============================================================
-- COMMUNICATION
-- ============================================================
create table tuition_announcements (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references tuition_workspaces(id) on delete restrict,
  title text not null,
  body text not null,
  kind announcement_kind not null default 'general',
  audience audience_kind not null default 'all',
  created_by uuid references tuition_profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_tuition_announcements_workspace on tuition_announcements(workspace_id, created_at desc);

create table tuition_announcement_targets (
  announcement_id uuid not null references tuition_announcements(id) on delete cascade,
  class_id uuid references tuition_classes(id) on delete cascade,
  student_id uuid references tuition_students(id) on delete cascade,
  check (class_id is not null or student_id is not null),
  primary key (announcement_id, coalesce(class_id, '00000000-0000-0000-0000-000000000000'::uuid), coalesce(student_id, '00000000-0000-0000-0000-000000000000'::uuid))
);

create table tuition_leave_requests (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references tuition_workspaces(id) on delete restrict,
  student_id uuid not null references tuition_students(id) on delete cascade,
  start_date date not null,
  end_date date not null,
  reason text not null,
  status leave_status not null default 'pending',
  teacher_remarks text,
  reviewed_by uuid references tuition_profiles(id),
  reviewed_at timestamptz,
  submitted_by uuid references tuition_profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);
create index idx_tuition_leave_student on tuition_leave_requests(student_id, start_date desc);
create index idx_tuition_leave_status on tuition_leave_requests(workspace_id, status);

create table tuition_notifications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references tuition_workspaces(id) on delete restrict,
  profile_id uuid not null references tuition_profiles(id) on delete cascade,
  kind notification_kind not null default 'system',
  title text not null,
  body text,
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index idx_tuition_notif_profile on tuition_notifications(profile_id, read_at, created_at desc);

create table tuition_audit_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references tuition_workspaces(id) on delete set null,
  actor_id uuid references tuition_profiles(id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index idx_tuition_audit_workspace on tuition_audit_logs(workspace_id, created_at desc);

-- ============================================================
-- updated_at trigger
-- ============================================================
create or replace function set_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

do $$
declare t text;
begin
  foreach t in array array['tuition_workspaces','tuition_profiles','tuition_students','tuition_classes','tuition_attendance_sessions',
    'tuition_attendance_records','tuition_lessons','tuition_homework','tuition_academic_progress','tuition_tests','tuition_fee_periods','tuition_payments',
    'tuition_announcements','tuition_leave_requests']
  loop
    execute format('create trigger %I before update on %I for each row execute function set_updated_at()', 'tr_' || t || '_updated', t);
  end loop;
end $$;
