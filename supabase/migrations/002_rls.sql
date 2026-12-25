-- ============================================================
-- THE GIRLS — Row Level Security
-- Migration 002.
-- Model: single-tenant workspace(s). Teachers see their workspace.
-- Parents see ONLY children linked through tuition_parent_students.
-- ============================================================

alter table tuition_workspaces enable row level security;
alter table tuition_profiles enable row level security;
alter table tuition_teachers enable row level security;
alter table tuition_parents enable row level security;
alter table tuition_students enable row level security;
alter table tuition_parent_students enable row level security;
alter table tuition_classes enable row level security;
alter table tuition_class_enrollments enable row level security;
alter table tuition_attendance_sessions enable row level security;
alter table tuition_attendance_records enable row level security;
alter table tuition_lessons enable row level security;
alter table tuition_lesson_students enable row level security;
alter table tuition_homework enable row level security;
alter table tuition_homework_assignments enable row level security;
alter table tuition_homework_submissions enable row level security;
alter table tuition_academic_progress enable row level security;
alter table tuition_tests enable row level security;
alter table tuition_test_results enable row level security;
alter table tuition_fee_periods enable row level security;
alter table tuition_payments enable row level security;
alter table tuition_payment_proofs enable row level security;
alter table tuition_announcements enable row level security;
alter table tuition_announcement_targets enable row level security;
alter table tuition_leave_requests enable row level security;
alter table tuition_notifications enable row level security;
alter table tuition_audit_logs enable row level security;

-- ------------------------------------------------------------
-- Helper functions (SECURITY DEFINER so policies can call them
-- without recursing through RLS)
-- ------------------------------------------------------------

create or replace function auth_role() returns user_role
language sql stable security definer set search_path = public as $$
  select role from tuition_profiles where id = auth.uid() and is_active;
$$;

create or replace function auth_workspace_id() returns uuid
language sql stable security definer set search_path = public as $$
  select workspace_id from tuition_profiles where id = auth.uid() and is_active;
$$;

create or replace function is_teacher() returns boolean
language sql stable security definer set search_path = public as $$
  select auth_role() = 'teacher';
$$;

create or replace function is_parent() returns boolean
language sql stable security definer set search_path = public as $$
  select auth_role() = 'parent';
$$;

create or replace function is_parent_of(p_student_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from tuition_parent_students ps
    join tuition_parents pa on pa.id = ps.parent_id
    where ps.student_id = p_student_id and pa.id = auth.uid()
  );
$$;

create or replace function visible_student_ids() returns setof uuid
language plpgsql stable security definer set search_path = public as $$
  begin
    if is_teacher() then
      return query select s.id from tuition_students s where s.workspace_id = auth_workspace_id();
    elsif is_parent() then
      return query select ps.student_id from tuition_parent_students ps where ps.parent_id = auth.uid();
    else
      return;
    end if;
  end;
$$;

-- ------------------------------------------------------------
-- tuition_profiles
-- ------------------------------------------------------------
create policy "tuition_profiles_select_self_or_teacher" on tuition_profiles for select
  using (id = auth.uid() or (is_teacher() and workspace_id = auth_workspace_id()));
create policy "tuition_profiles_update_self" on tuition_profiles for update
  using (id = auth.uid()) with check (id = auth.uid() and role = (select role from tuition_profiles old where old.id = id));
create policy "tuition_profiles_insert_service" on tuition_profiles for insert
  with check (auth.uid() is not null);

-- ------------------------------------------------------------
-- tuition_workspaces
-- ------------------------------------------------------------
create policy "tuition_workspace_select_member" on tuition_workspaces for select
  using (id = auth_workspace_id());
create policy "tuition_workspace_update_teacher" on tuition_workspaces for update
  using (is_teacher() and id = auth_workspace_id())
  with check (is_teacher() and id = auth_workspace_id());

-- ------------------------------------------------------------
-- tuition_teachers / tuition_parents
-- ------------------------------------------------------------
create policy "tuition_teachers_select" on tuition_teachers for select
  using (workspace_id = auth_workspace_id() or id = auth.uid());
create policy "tuition_parents_select_linked" on tuition_parents for select
  using (id = auth.uid() or (is_teacher() and workspace_id = auth_workspace_id()));

-- ------------------------------------------------------------
-- tuition_students
-- ------------------------------------------------------------
create policy "tuition_students_select_visible" on tuition_students for select
  using (
    (is_teacher() and workspace_id = auth_workspace_id())
    or (is_parent() and id in (select student_id from tuition_parent_students where parent_id = auth.uid()))
  );
create policy "tuition_students_write_teacher" on tuition_students for insert
  with check (is_teacher() and workspace_id = auth_workspace_id());
create policy "tuition_students_update_teacher" on tuition_students for update
  using (is_teacher() and workspace_id = auth_workspace_id())
  with check (is_teacher() and workspace_id = auth_workspace_id());
create policy "tuition_students_delete_teacher" on tuition_students for delete
  using (is_teacher() and workspace_id = auth_workspace_id());

-- ------------------------------------------------------------
-- tuition_parent_students
-- ------------------------------------------------------------
create policy "tuition_parent_students_select" on tuition_parent_students for select
  using (
    parent_id = auth.uid()
    or (is_teacher() and student_id in (select id from tuition_students where workspace_id = auth_workspace_id()))
  );
create policy "tuition_parent_students_write_teacher" on tuition_parent_students for all
  using (is_teacher() and student_id in (select id from tuition_students where workspace_id = auth_workspace_id()))
  with check (is_teacher() and student_id in (select id from tuition_students where workspace_id = auth_workspace_id()));

-- ------------------------------------------------------------
-- tuition_classes & tuition_class_enrollments
-- ------------------------------------------------------------
create policy "tuition_classes_select" on tuition_classes for select
  using (
    (is_teacher() and workspace_id = auth_workspace_id())
    or (is_parent() and id in (
      select ce.class_id from tuition_class_enrollments ce
      where ce.student_id in (select student_id from tuition_parent_students where parent_id = auth.uid())
    ))
  );
create policy "tuition_classes_write_teacher" on tuition_classes for all
  using (is_teacher() and workspace_id = auth_workspace_id())
  with check (is_teacher() and workspace_id = auth_workspace_id());

create policy "tuition_enrollments_select" on tuition_class_enrollments for select
  using (
    student_id in (select visible_student_ids())
    or (is_parent() and student_id in (select student_id from tuition_parent_students where parent_id = auth.uid()))
  );
create policy "tuition_enrollments_write_teacher" on tuition_class_enrollments for all
  using (is_teacher() and class_id in (select id from tuition_classes where workspace_id = auth_workspace_id()))
  with check (is_teacher() and class_id in (select id from tuition_classes where workspace_id = auth_workspace_id()));

-- ------------------------------------------------------------
-- tuition_attendance_sessions & tuition_attendance_records
-- ------------------------------------------------------------
create policy "tuition_att_sessions_select" on tuition_attendance_sessions for select
  using (
    (is_teacher() and workspace_id = auth_workspace_id())
    or (is_parent() and class_id in (
      select ce.class_id from tuition_class_enrollments ce
      where ce.student_id in (select student_id from tuition_parent_students where parent_id = auth.uid())
    ))
  );
create policy "tuition_att_sessions_write_teacher" on tuition_attendance_sessions for all
  using (is_teacher() and workspace_id = auth_workspace_id())
  with check (is_teacher() and workspace_id = auth_workspace_id());

create policy "tuition_att_records_select" on tuition_attendance_records for select
  using (
    student_id in (select visible_student_ids())
    or session_id in (
      select s.id from tuition_attendance_sessions s
      where s.class_id in (
        select ce.class_id from tuition_class_enrollments ce
        where ce.student_id in (select student_id from tuition_parent_students where parent_id = auth.uid())
      )
    )
  );
create policy "tuition_att_records_write_teacher" on tuition_attendance_records for all
  using (is_teacher() and session_id in (select id from tuition_attendance_sessions where workspace_id = auth_workspace_id()))
  with check (is_teacher() and session_id in (select id from tuition_attendance_sessions where workspace_id = auth_workspace_id()));

-- ------------------------------------------------------------
-- tuition_lessons & tuition_lesson_students
-- ------------------------------------------------------------
create policy "tuition_lessons_select" on tuition_lessons for select
  using (
    (is_teacher() and workspace_id = auth_workspace_id())
    or (is_parent() and id in (
      select ls.lesson_id from tuition_lesson_students ls
      where ls.student_id in (select student_id from tuition_parent_students where parent_id = auth.uid())
    ))
    or (is_parent() and class_id in (
      select ce.class_id from tuition_class_enrollments ce
      where ce.student_id in (select student_id from tuition_parent_students where parent_id = auth.uid())
    ))
  );
create policy "tuition_lessons_write_teacher" on tuition_lessons for all
  using (is_teacher() and workspace_id = auth_workspace_id())
  with check (is_teacher() and workspace_id = auth_workspace_id());

create policy "tuition_lesson_students_select" on tuition_lesson_students for select
  using (student_id in (select visible_student_ids()));
create policy "tuition_lesson_students_write_teacher" on tuition_lesson_students for all
  using (is_teacher() and lesson_id in (select id from tuition_lessons where workspace_id = auth_workspace_id()))
  with check (is_teacher() and lesson_id in (select id from tuition_lessons where workspace_id = auth_workspace_id()));

-- ------------------------------------------------------------
-- tuition_homework, assignments, submissions
-- ------------------------------------------------------------
create policy "tuition_homework_select" on tuition_homework for select
  using (
    (is_teacher() and workspace_id = auth_workspace_id())
    or id in (select homework_id from tuition_homework_assignments
              where student_id in (select student_id from tuition_parent_students where parent_id = auth.uid()))
  );
create policy "tuition_homework_write_teacher" on tuition_homework for all
  using (is_teacher() and workspace_id = auth_workspace_id())
  with check (is_teacher() and workspace_id = auth_workspace_id());

create policy "tuition_hw_assign_select" on tuition_homework_assignments for select
  using (
    student_id in (select visible_student_ids())
    or homework_id in (select id from tuition_homework where workspace_id = auth_workspace_id() and is_teacher())
  );
create policy "tuition_hw_assign_write_teacher" on tuition_homework_assignments for all
  using (is_teacher() and homework_id in (select id from tuition_homework where workspace_id = auth_workspace_id()))
  with check (is_teacher() and homework_id in (select id from tuition_homework where workspace_id = auth_workspace_id()));

create policy "tuition_hw_sub_select" on tuition_homework_submissions for select
  using (
    student_id in (select visible_student_ids())
    or homework_id in (select id from tuition_homework where workspace_id = auth_workspace_id() and is_teacher())
  );
create policy "tuition_hw_sub_insert_parent" on tuition_homework_submissions for insert
  with check (
    is_parent_of(student_id)
    and homework_id in (select ha.homework_id from tuition_homework_assignments ha where ha.student_id = tuition_homework_submissions.student_id)
  );
create policy "tuition_hw_sub_update_parent_own" on tuition_homework_submissions for update
  using (is_parent_of(student_id))
  with check (is_parent_of(student_id));
create policy "tuition_hw_sub_write_teacher" on tuition_homework_submissions for all
  using (is_teacher() and homework_id in (select id from tuition_homework where workspace_id = auth_workspace_id()))
  with check (is_teacher() and homework_id in (select id from tuition_homework where workspace_id = auth_workspace_id()));

-- ------------------------------------------------------------
-- tuition_academic_progress
-- ------------------------------------------------------------
create policy "tuition_progress_select" on tuition_academic_progress for select
  using (
    (is_teacher() and workspace_id = auth_workspace_id())
    or (is_parent() and student_id in (select student_id from tuition_parent_students where parent_id = auth.uid()))
  );
create policy "tuition_progress_write_teacher" on tuition_academic_progress for all
  using (is_teacher() and workspace_id = auth_workspace_id())
  with check (is_teacher() and workspace_id = auth_workspace_id());

-- ------------------------------------------------------------
-- tuition_tests & tuition_test_results
-- ------------------------------------------------------------
create policy "tuition_tests_select" on tuition_tests for select
  using (
    (is_teacher() and workspace_id = auth_workspace_id())
    or (is_parent() and id in (select test_id from tuition_test_results
        where student_id in (select student_id from tuition_parent_students where parent_id = auth.uid())))
  );
create policy "tuition_tests_write_teacher" on tuition_tests for all
  using (is_teacher() and workspace_id = auth_workspace_id())
  with check (is_teacher() and workspace_id = auth_workspace_id());

create policy "tuition_results_select_scoped" on tuition_test_results for select
  using (
    (is_teacher() and test_id in (select id from tuition_tests where workspace_id = auth_workspace_id()))
    or (is_parent() and student_id in (select student_id from tuition_parent_students where parent_id = auth.uid()))
  );
create policy "tuition_results_write_teacher" on tuition_test_results for all
  using (is_teacher() and test_id in (select id from tuition_tests where workspace_id = auth_workspace_id()))
  with check (is_teacher() and test_id in (select id from tuition_tests where workspace_id = auth_workspace_id()));

-- ------------------------------------------------------------
-- tuition_fee_periods, tuition_payments, tuition_payment_proofs
-- ------------------------------------------------------------
create policy "tuition_fee_periods_select" on tuition_fee_periods for select
  using (
    (is_teacher() and workspace_id = auth_workspace_id())
    or (is_parent() and student_id in (select student_id from tuition_parent_students where parent_id = auth.uid()))
  );
create policy "tuition_fee_periods_write_teacher" on tuition_fee_periods for all
  using (is_teacher() and workspace_id = auth_workspace_id())
  with check (is_teacher() and workspace_id = auth_workspace_id());

create policy "tuition_payments_select" on tuition_payments for select
  using (
    (is_teacher() and workspace_id = auth_workspace_id())
    or (is_parent() and student_id in (select student_id from tuition_parent_students where parent_id = auth.uid()))
  );
create policy "tuition_payments_write_teacher" on tuition_payments for all
  using (is_teacher() and workspace_id = auth_workspace_id())
  with check (is_teacher() and workspace_id = auth_workspace_id());
create policy "payments_insert_parent_claim" on tuition_payments for insert
  with check (
    is_parent_of(student_id)
    and verification = 'pending'
    and submitted_by = auth.uid()
  );
create policy "payments_update_parent_claim" on tuition_payments for update
  using (is_parent_of(student_id) and verification = 'pending' and submitted_by = auth.uid())
  with check (is_parent_of(student_id) and verification = 'pending' and submitted_by = auth.uid());

create policy "tuition_payment_proofs_select" on tuition_payment_proofs for select
  using (payment_id in (select id from tuition_payments
    where (is_teacher() and workspace_id = auth_workspace_id())
       or (is_parent() and student_id in (select student_id from tuition_parent_students where parent_id = auth.uid()))));
create policy "tuition_payment_proofs_insert" on tuition_payment_proofs for insert
  with check (payment_id in (select id from tuition_payments
    where (is_teacher() and workspace_id = auth_workspace_id())
       or (is_parent() and student_id in (select student_id from tuition_parent_students where parent_id = auth.uid()))));

-- ------------------------------------------------------------
-- tuition_announcements & targets
-- ------------------------------------------------------------
create policy "tuition_announcements_select" on tuition_announcements for select
  using (
    workspace_id = auth_workspace_id()
    or (is_parent() and (
      audience = 'all'
      or id in (select announcement_id from tuition_announcement_targets where student_id in
                (select student_id from tuition_parent_students where parent_id = auth.uid()))
      or id in (select announcement_id from tuition_announcement_targets where class_id in (
                select ce.class_id from tuition_class_enrollments ce
                where ce.student_id in (select student_id from tuition_parent_students where parent_id = auth.uid())))
    ))
  );
create policy "tuition_announcements_write_teacher" on tuition_announcements for all
  using (is_teacher() and workspace_id = auth_workspace_id())
  with check (is_teacher() and workspace_id = auth_workspace_id());

create policy "tuition_announcement_targets_select" on tuition_announcement_targets for select
  using (announcement_id in (select id from tuition_announcements where workspace_id = auth_workspace_id()));
create policy "tuition_announcement_targets_write_teacher" on tuition_announcement_targets for all
  using (is_teacher() and announcement_id in (select id from tuition_announcements where workspace_id = auth_workspace_id()))
  with check (is_teacher() and announcement_id in (select id from tuition_announcements where workspace_id = auth_workspace_id()));

-- ------------------------------------------------------------
-- tuition_leave_requests
-- ------------------------------------------------------------
create policy "tuition_leave_select" on tuition_leave_requests for select
  using (
    (is_teacher() and workspace_id = auth_workspace_id())
    or (is_parent() and student_id in (select student_id from tuition_parent_students where parent_id = auth.uid()))
  );
create policy "tuition_leave_insert_parent" on tuition_leave_requests for insert
  with check (is_parent_of(student_id) and submitted_by = auth.uid() and status = 'pending');
create policy "tuition_leave_update_parent_own" on tuition_leave_requests for update
  using (is_parent_of(student_id) and submitted_by = auth.uid() and status = 'pending')
  with check (is_parent_of(student_id) and submitted_by = auth.uid() and status = 'pending');
create policy "tuition_leave_write_teacher" on tuition_leave_requests for all
  using (is_teacher() and workspace_id = auth_workspace_id())
  with check (is_teacher() and workspace_id = auth_workspace_id());

-- ------------------------------------------------------------
-- tuition_notifications & tuition_audit_logs
-- ------------------------------------------------------------
create policy "tuition_notif_select_own" on tuition_notifications for select
  using (profile_id = auth.uid());
create policy "tuition_notif_update_own" on tuition_notifications for update
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy "tuition_notif_insert_admin" on tuition_notifications for insert
  with check (is_teacher());

create policy "tuition_audit_select_teacher" on tuition_audit_logs for select
  using (is_teacher() and workspace_id = auth_workspace_id());
create policy "tuition_audit_insert" on tuition_audit_logs for insert
  with check (workspace_id = auth_workspace_id() or actor_id = auth.uid());
