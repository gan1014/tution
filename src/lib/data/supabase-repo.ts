import "server-only";
import type {
  Announcement,
  AppNotification,
  AttendanceRecord,
  AttendanceSession,
  ClassGroup,
  DashboardStats,
  FeePeriod,
  FileRef,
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
import { createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

type Options = { status?: "active" | "archived" | "all"; q?: string; class_id?: string };

/**
 * Production repository — talks to Supabase Postgres (`tuition_*` schema) with RLS enforced.
 * Every query runs as the authenticated user; privileged operations use SECURITY DEFINER RPCs
 * or the server-only admin client after teacher authorization.
 */
export class SupabaseRepo implements DataRepo {
  private sb() {
    return createServerClient();
  }

  private async currentProfile() {
    const sb = await this.sb();
    const { data: authData } = await sb.auth.getUser();
    if (!authData.user) return null;
    const { data: profile } = await sb
      .from("tuition_profiles")
      .select("id,workspace_id,role,full_name,is_active")
      .eq("id", authData.user.id)
      .maybeSingle();
    if (!profile || profile.is_active === false) return null;
    return profile;
  }

  private async logAudit(
    workspaceId: string | null | undefined,
    action: string,
    entity: string,
    entityId?: string | null,
    details: Record<string, unknown> = {}
  ) {
    try {
      const sb = await this.sb();
      const { data: authData } = await sb.auth.getUser();
      await sb.from("tuition_audit_logs").insert({
        workspace_id: workspaceId ?? null,
        actor_id: authData.user?.id ?? null,
        action,
        entity,
        entity_id: entityId ?? null,
        details,
      });
    } catch {
      // Audit logging must not break primary mutations.
    }
  }

  private async notifyParentsOfStudents(
    workspaceId: string,
    studentIds: string[],
    kind: AppNotification["kind"],
    title: string,
    body?: string | null,
    data: Record<string, unknown> = {}
  ) {
    if (!studentIds.length) return;
    try {
      const sb = await this.sb();
      const { data: links } = await sb
        .from("tuition_parent_students")
        .select("parent_id")
        .in("student_id", studentIds);
      const uniqueParents = [...new Set((links ?? []).map((l) => l.parent_id))];
      if (!uniqueParents.length) return;
      await sb.from("tuition_notifications").insert(
        uniqueParents.map((profile_id) => ({
          workspace_id: workspaceId,
          profile_id,
          kind,
          title,
          body: body ?? null,
          data,
        }))
      );
    } catch {
      // Non-fatal notification failure.
    }
  }

  getSession() {
    return null; // provided by auth layer
  }

  async getDashboardStats(): Promise<DashboardStats> {
    const sb = await this.sb();
    const [
      { data: students },
      { data: parents },
      { data: today },
      { data: fees },
      { data: verifiedPayments },
      { data: hw },
      { data: tests },
      { data: leaves },
    ] = await Promise.all([
      sb.from("tuition_students").select("id,status").eq("status", "active"),
      sb.from("tuition_parents").select("id"),
      sb.rpc("tuition_dashboard_today_stats"),
      sb.from("tuition_fee_periods").select("id,amount,discount,status,due_date"),
      sb.from("tuition_payments").select("fee_period_id,amount,paid_on").eq("verification", "verified"),
      sb.from("tuition_homework_assignments").select("status,tuition_homework!inner(due_date)"),
      sb.from("tuition_tests").select("test_date"),
      sb.from("tuition_leave_requests").select("status"),
    ]);

    const t = (today as { present?: number; absent?: number; late?: number; total?: number } | null) ?? {};
    const paidByPeriod = new Map<string, number>();
    for (const p of verifiedPayments ?? []) {
      if (p.fee_period_id) {
        paidByPeriod.set(p.fee_period_id, (paidByPeriod.get(p.fee_period_id) ?? 0) + Number(p.amount));
      }
    }

    const collected = (verifiedPayments ?? []).reduce((a, p) => a + Number(p.amount), 0);
    const pending = (fees ?? [])
      .filter((f) => f.status !== "paid")
      .reduce((a, f) => {
        const net = Math.max(0, Number(f.amount) - Number(f.discount));
        const paid = paidByPeriod.get(f.id) ?? 0;
        return a + Math.max(0, net - paid);
      }, 0);

    const now = Date.now();
    return {
      total_students: (students ?? []).length,
      total_parents: (parents ?? []).length,
      present_today: t.present ?? 0,
      absent_today: t.absent ?? 0,
      late_today: t.late ?? 0,
      attendance_pct: t.total ? Math.round((((t.present ?? 0) + (t.late ?? 0)) / t.total) * 1000) / 10 : null,
      fees_collected: collected,
      fees_pending: pending,
      homework_pending: (hw ?? []).filter((h) => h.status === "assigned").length,
      upcoming_tests: (tests ?? []).filter((x) => new Date(x.test_date).getTime() >= now - 86400000).length,
      leave_pending: (leaves ?? []).filter((l) => l.status === "pending").length,
      attention_count: (fees ?? []).filter((f) => f.status === "overdue").length,
    };
  }

  async getRecentActivity() {
    const sb = await this.sb();
    const { data } = await sb
      .from("tuition_audit_logs")
      .select("id,action,entity,created_at,tuition_profiles:actor_id(full_name)")
      .order("created_at", { ascending: false })
      .limit(8);
    return (data ?? []).map((r) => ({
      id: r.id,
      action: r.action,
      entity: r.entity,
      actor_name: (r.tuition_profiles as unknown as { full_name?: string } | null)?.full_name ?? undefined,
      created_at: r.created_at,
    }));
  }

  async getUpcoming() {
    const sb = await this.sb();
    const today = new Date().toISOString().slice(0, 10);
    const [{ data: tests }, { data: homework }, { data: leave }] = await Promise.all([
      sb.from("tuition_tests").select("*").gte("test_date", today).order("test_date").limit(4),
      sb.from("tuition_homework").select("*,tuition_classes(name)").gte("due_date", today).order("due_date").limit(4),
      sb.from("tuition_leave_requests").select("*,tuition_students(full_name)").eq("status", "pending").order("created_at", { ascending: false }).limit(4),
    ]);
    return {
      tests: (tests ?? []) as Test[],
      homework: ((homework ?? []) as unknown as (Homework & { tuition_classes: { name: string } | null })[]).map((h) => ({
        ...h,
        class_name: h.tuition_classes?.name ?? undefined,
      })),
      leave: ((leave ?? []) as unknown as (LeaveRequest & { tuition_students: { full_name: string } | null })[]).map((l) => ({
        ...l,
        student_name: l.tuition_students?.full_name ?? undefined,
      })),
    };
  }

  async listStudents(opts?: Options): Promise<Student[]> {
    const sb = await this.sb();
    let q = sb.from("tuition_students").select("*");
    if ((opts?.status ?? "active") !== "all") q = q.eq("status", opts?.status ?? "active");
    if (opts?.q) q = q.or(`full_name.ilike.%${opts.q}%,school.ilike.%${opts.q}%`);
    if (opts?.class_id) {
      const { data: enr } = await sb.from("tuition_class_enrollments").select("student_id").eq("class_id", opts.class_id).is("archived_at", null);
      const ids = (enr ?? []).map((e) => e.student_id);
      if (!ids.length) return [];
      q = q.in("id", ids);
    }
    const { data, error } = await q.order("full_name");
    if (error) throw error;
    return (data ?? []) as Student[];
  }

  async getStudent(id: string): Promise<Student | null> {
    const sb = await this.sb();
    const { data } = await sb.from("tuition_students").select("*").eq("id", id).maybeSingle();
    return (data as Student) ?? null;
  }

  async createStudent(data: StudentInput): Promise<Student> {
    const sb = await this.sb();
    const profile = await this.currentProfile();
    if (!profile) throw new Error("Unauthorized");
    const { data: created, error } = await sb
      .from("tuition_students")
      .insert({ ...data, workspace_id: profile.workspace_id, created_by: profile.id, status: "active" })
      .select("*")
      .single();
    if (error) throw error;
    await this.logAudit(profile.workspace_id, "student_created", "tuition_students", created.id, { full_name: created.full_name });
    return created as Student;
  }

  async updateStudent(id: string, data: Partial<StudentInput>): Promise<void> {
    const sb = await this.sb();
    const { error } = await sb.from("tuition_students").update(data).eq("id", id);
    if (error) throw error;
  }

  async setStudentStatus(id: string, status: "active" | "archived"): Promise<void> {
    const sb = await this.sb();
    const { error } = await sb.from("tuition_students").update({ status }).eq("id", id);
    if (error) throw error;
  }

  async linkParent(student_id: string, parent_profile_id: string): Promise<void> {
    const sb = await this.sb();
    const { error } = await sb.from("tuition_parent_students").insert({ parent_id: parent_profile_id, student_id });
    if (error && error.code !== "23505") throw error;
  }

  async listParents(): Promise<ParentProfile[]> {
    const sb = await this.sb();
    const { data: profiles } = await sb
      .from("tuition_profiles")
      .select("*, tuition_parents!inner(id, tuition_parent_students(student_id, tuition_students(*)))")
      .eq("role", "parent")
      .order("full_name");

    return (profiles ?? []).map((p) => {
      const parentRow = p.tuition_parents as unknown as {
        tuition_parent_students?: { tuition_students: Student | null }[];
      } | null;
      const links = parentRow?.tuition_parent_students ?? [];
      const { tuition_parents: _drop, ...rest } = p as Record<string, unknown>;
      return {
        ...(rest as unknown as ParentProfile),
        children: links.map((l) => l.tuition_students).filter((s): s is Student => Boolean(s)),
      };
    });
  }

  async inviteParent(data: { full_name: string; email: string; phone?: string; student_ids: string[] }): Promise<{ invite_url: string }> {
    const profile = await this.currentProfile();
    if (!profile || profile.role !== "teacher") throw new Error("Forbidden");

    const admin = createAdminClient();
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
    const redirectTo = `${siteUrl}/accept-invite`;

    // Verify all student_ids belong to this teacher's workspace
    const sb = await this.sb();
    const { data: validStudents } = await sb
      .from("tuition_students")
      .select("id")
      .eq("workspace_id", profile.workspace_id)
      .in("id", data.student_ids);
    const validIds = (validStudents ?? []).map((s) => s.id);
    if (!validIds.length) throw new Error("No valid students selected");

    let userId: string | undefined;
    let inviteUrl = `${siteUrl}/login`;

    const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
      type: "invite",
      email: data.email,
      options: { redirectTo, data: { full_name: data.full_name, role: "parent" } },
    });

    if (linkErr) {
      // User may already exist in shared auth.users; look them up or invite
      const { data: existingList } = await admin.auth.admin.listUsers({ perPage: 1000 });
      const existingUser = existingList?.users?.find((u) => u.email?.toLowerCase() === data.email.toLowerCase());
      if (!existingUser) throw linkErr;
      userId = existingUser.id;
    } else {
      userId = linkData.user?.id;
      inviteUrl = linkData.properties?.action_link ?? inviteUrl;
    }

    if (!userId) throw new Error("Could not provision parent user");

    const { error: profErr } = await admin.from("tuition_profiles").upsert({
      id: userId,
      workspace_id: profile.workspace_id,
      role: "parent",
      full_name: data.full_name,
      phone: data.phone ?? null,
      is_active: true,
    });
    if (profErr) throw profErr;

    const { error: parErr } = await admin.from("tuition_parents").upsert({
      id: userId,
      workspace_id: profile.workspace_id,
      primary_contact: true,
    });
    if (parErr) throw parErr;

    for (const sid of validIds) {
      const { error: psErr } = await admin
        .from("tuition_parent_students")
        .upsert({ parent_id: userId, student_id: sid }, { onConflict: "parent_id,student_id" });
      if (psErr) throw psErr;
    }

    await this.logAudit(profile.workspace_id, "parent_invited", "tuition_parents", userId, {
      email: data.email,
      student_count: validIds.length,
    });

    return { invite_url: inviteUrl };
  }

  async getMyChildren(): Promise<Student[]> {
    const sb = await this.sb();
    const { data, error } = await sb.rpc("tuition_my_children");
    if (error) throw error;
    return (data ?? []) as Student[];
  }

  async listClasses(opts?: { include_archived?: boolean }): Promise<ClassGroup[]> {
    const sb = await this.sb();
    let q = sb.from("tuition_classes").select("*, tuition_class_enrollments(count)");
    if (!opts?.include_archived) q = q.is("archived_at", null);
    const { data } = await q.order("name");
    return (data ?? []).map((c) => ({
      ...(c as ClassGroup),
      member_count: (c.tuition_class_enrollments as unknown as { count: number }[] | null)?.[0]?.count ?? 0,
    }));
  }

  async createClass(data: { name: string; subjects: string[]; schedule?: string; student_ids?: string[] }): Promise<ClassGroup> {
    const sb = await this.sb();
    const profile = await this.currentProfile();
    if (!profile) throw new Error("Unauthorized");
    const { data: cls, error } = await sb
      .from("tuition_classes")
      .insert({ workspace_id: profile.workspace_id, name: data.name, subjects: data.subjects, schedule: data.schedule ?? null })
      .select("*")
      .single();
    if (error) throw error;
    if (data.student_ids?.length) {
      await sb.from("tuition_class_enrollments").insert(data.student_ids.map((sid) => ({ class_id: cls.id, student_id: sid })));
    }
    await this.logAudit(profile.workspace_id, "group_created", "tuition_classes", cls.id, { name: cls.name });
    return { ...(cls as ClassGroup), member_count: data.student_ids?.length ?? 0 };
  }

  async updateClass(id: string, data: { name?: string; subjects?: string[]; schedule?: string; student_ids?: string[] }): Promise<void> {
    const sb = await this.sb();
    const { student_ids, ...rest } = data;
    if (Object.keys(rest).length) {
      const { error } = await sb.from("tuition_classes").update(rest).eq("id", id);
      if (error) throw error;
    }
    if (student_ids) {
      await sb.from("tuition_class_enrollments").delete().eq("class_id", id);
      if (student_ids.length) {
        await sb.from("tuition_class_enrollments").insert(student_ids.map((sid) => ({ class_id: id, student_id: sid })));
      }
    }
  }

  async setClassArchived(id: string, archived: boolean): Promise<void> {
    const sb = await this.sb();
    const { error } = await sb
      .from("tuition_classes")
      .update({ archived_at: archived ? new Date().toISOString() : null })
      .eq("id", id);
    if (error) throw error;
  }

  async getClassMembers(class_id: string): Promise<Student[]> {
    const sb = await this.sb();
    const { data } = await sb
      .from("tuition_class_enrollments")
      .select("tuition_students(*)")
      .eq("class_id", class_id)
      .is("archived_at", null);
    return ((data ?? []) as unknown as { tuition_students: Student | null }[])
      .map((r) => r.tuition_students)
      .filter((s): s is Student => Boolean(s));
  }

  async getAttendance(session_date: string, class_id: string) {
    const sb = await this.sb();
    const { data: session } = await sb
      .from("tuition_attendance_sessions")
      .select("*")
      .eq("session_date", session_date)
      .eq("class_id", class_id)
      .maybeSingle();
    if (!session) return { session: null, records: [] as AttendanceRecord[] };
    const { data: records } = await sb.from("tuition_attendance_records").select("*").eq("session_id", session.id);
    return { session: session as AttendanceSession, records: (records ?? []) as AttendanceRecord[] };
  }

  async markAttendance(session_date: string, class_id: string, rows: AttendanceRow[]): Promise<void> {
    const sb = await this.sb();
    const profile = await this.currentProfile();
    if (!profile) throw new Error("Unauthorized");
    const { data: existing } = await sb
      .from("tuition_attendance_sessions")
      .select("id")
      .eq("session_date", session_date)
      .eq("class_id", class_id)
      .maybeSingle();
    let sessionId = existing?.id as string | undefined;
    if (!sessionId) {
      const { data: created, error } = await sb
        .from("tuition_attendance_sessions")
        .insert({ workspace_id: profile.workspace_id, class_id, session_date, created_by: profile.id })
        .select("id")
        .single();
      if (error) throw error;
      sessionId = created.id;
    }
    const { error } = await sb.rpc("tuition_mark_attendance", {
      p_session_id: sessionId,
      p_rows: rows,
    });
    if (error) throw error;
    await this.logAudit(profile.workspace_id, "attendance_marked", "tuition_attendance_sessions", sessionId, {
      session_date,
      count: rows.length,
    });
  }

  async getMonthAttendance(class_id: string, month: string) {
    const sb = await this.sb();
    const start = `${month}-01`;
    const [y, m] = month.split("-").map(Number);
    const end = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
    const { data: sessions } = await sb
      .from("tuition_attendance_sessions")
      .select("id")
      .eq("class_id", class_id)
      .gte("session_date", start)
      .lte("session_date", end);
    const ids = (sessions ?? []).map((s) => s.id);
    if (!ids.length) return [];
    const { data: recs } = await sb.from("tuition_attendance_records").select("student_id,status").in("session_id", ids);
    const map = new Map<string, { present: number; total: number }>();
    for (const r of recs ?? []) {
      const cur = map.get(r.student_id) ?? { present: 0, total: 0 };
      cur.total++;
      if (r.status === "present" || r.status === "late") cur.present++;
      map.set(r.student_id, cur);
    }
    return [...map.entries()].map(([student_id, v]) => ({
      student_id,
      present: v.present,
      total: v.total,
      pct: Math.round((v.present / v.total) * 1000) / 10,
    }));
  }

  async getStudentAttendance(student_id: string, limit = 30) {
    const sb = await this.sb();
    const { data } = await sb
      .from("tuition_attendance_records")
      .select("status, tuition_attendance_sessions(session_date)")
      .eq("student_id", student_id)
      .order("created_at", { ascending: false })
      .limit(limit);
    return (data ?? [])
      .map((r) => ({
        date: (r.tuition_attendance_sessions as unknown as { session_date: string } | null)?.session_date ?? "",
        status: r.status as AttendanceRecord["status"],
      }))
      .filter((x) => x.date);
  }

  async listLessons(opts?: { student_id?: string; limit?: number }): Promise<Lesson[]> {
    const sb = await this.sb();
    const { data, error } = await sb
      .from("tuition_lessons")
      .select("*, tuition_classes(name)")
      .order("lesson_date", { ascending: false })
      .limit(opts?.limit ?? 100);
    if (error) throw error;
    const raw = (data ?? []) as unknown as (Lesson & { tuition_classes: { name: string } | null })[];
    let lessons: Lesson[] = raw.map((l) => {
      const { tuition_classes, ...rest } = l;
      return { ...rest, class_name: tuition_classes?.name ?? undefined };
    });
    if (opts?.student_id) {
      const { data: enr } = await sb.from("tuition_class_enrollments").select("class_id").eq("student_id", opts.student_id).is("archived_at", null);
      const cids = new Set((enr ?? []).map((e) => e.class_id));
      lessons = lessons.filter((l) => l.class_id && cids.has(l.class_id));
    }
    return lessons;
  }

  async createLesson(data: LessonInput): Promise<Lesson> {
    const sb = await this.sb();
    const profile = await this.currentProfile();
    if (!profile) throw new Error("Unauthorized");
    const { individual_remarks, ...rest } = data;
    const { data: lesson, error } = await sb
      .from("tuition_lessons")
      .insert({ ...rest, workspace_id: profile.workspace_id, created_by: profile.id })
      .select("*")
      .single();
    if (error) throw error;
    if (individual_remarks?.length) {
      await sb.from("tuition_lesson_students").insert(individual_remarks.map((r) => ({ lesson_id: lesson.id, ...r })));
    }
    await this.logAudit(profile.workspace_id, "lesson_recorded", "tuition_lessons", lesson.id, { subject: lesson.subject });
    return lesson as Lesson;
  }

  async deleteLesson(id: string): Promise<void> {
    const sb = await this.sb();
    const { error } = await sb.from("tuition_lessons").delete().eq("id", id);
    if (error) throw error;
  }

  async listHomework(opts?: { student_id?: string }): Promise<Homework[]> {
    const sb = await this.sb();
    let filterIds: Set<string> | null = null;
    if (opts?.student_id) {
      const { data: assigns } = await sb
        .from("tuition_homework_assignments")
        .select("homework_id")
        .eq("student_id", opts.student_id);
      filterIds = new Set((assigns ?? []).map((a) => a.homework_id));
      if (!filterIds.size) return [];
    }

    const { data, error } = await sb
      .from("tuition_homework")
      .select("*, tuition_classes(name), tuition_homework_assignments(count), tuition_homework_submissions(count)")
      .order("due_date", { ascending: false });
    if (error) throw error;

    type RawHw = Homework & {
      tuition_classes: { name: string } | null;
      tuition_homework_assignments: { count: number }[] | null;
      tuition_homework_submissions: { count: number }[] | null;
    };

    const list = ((data ?? []) as unknown as RawHw[]).map((h) => {
      const { tuition_classes, tuition_homework_assignments, tuition_homework_submissions, ...rest } = h;
      return {
        ...rest,
        class_name: tuition_classes?.name ?? undefined,
        assigned_count: tuition_homework_assignments?.[0]?.count ?? 0,
        submitted_count: tuition_homework_submissions?.[0]?.count ?? 0,
      };
    });

    return filterIds ? list.filter((h) => filterIds!.has(h.id)) : list;
  }

  async createHomework(data: HomeworkInput): Promise<Homework> {
    const sb = await this.sb();
    const profile = await this.currentProfile();
    if (!profile) throw new Error("Unauthorized");
    const { student_ids, ...rest } = data;
    const { data: hw, error } = await sb
      .from("tuition_homework")
      .insert({ ...rest, workspace_id: profile.workspace_id, created_by: profile.id })
      .select("*")
      .single();
    if (error) throw error;
    let targets = student_ids ?? [];
    if (!targets.length && data.class_id) {
      const { data: enr } = await sb.from("tuition_class_enrollments").select("student_id").eq("class_id", data.class_id).is("archived_at", null);
      targets = (enr ?? []).map((e) => e.student_id);
    }
    if (targets.length) {
      await sb.from("tuition_homework_assignments").insert(targets.map((sid) => ({ homework_id: hw.id, student_id: sid })));
      await this.notifyParentsOfStudents(profile.workspace_id, targets, "homework", `New ${hw.subject} homework`, `Due ${hw.due_date}`, {
        homework_id: hw.id,
      });
    }
    await this.logAudit(profile.workspace_id, "homework_created", "tuition_homework", hw.id, { subject: hw.subject });
    return hw as Homework;
  }

  async listSubmissions(homework_id: string): Promise<HomeworkSubmission[]> {
    const sb = await this.sb();
    const { data } = await sb
      .from("tuition_homework_submissions")
      .select("*")
      .eq("homework_id", homework_id)
      .order("submitted_at", { ascending: false });
    return (data ?? []) as HomeworkSubmission[];
  }

  async getStudentSubmissions(student_id: string): Promise<HomeworkSubmission[]> {
    const sb = await this.sb();
    const { data } = await sb
      .from("tuition_homework_submissions")
      .select("*")
      .eq("student_id", student_id)
      .order("submitted_at", { ascending: false });
    return (data ?? []) as HomeworkSubmission[];
  }

  async submitHomework(homework_id: string, student_id: string, files: { path: string; label: string; type: string }[], note?: string): Promise<void> {
    const sb = await this.sb();
    const { error } = await sb
      .from("tuition_homework_submissions")
      .upsert(
        { homework_id, student_id, files, note: note ?? null, status: "submitted", submitted_at: new Date().toISOString() },
        { onConflict: "homework_id,student_id" }
      );
    if (error) throw error;
    await sb.from("tuition_homework_assignments").update({ status: "submitted" }).eq("homework_id", homework_id).eq("student_id", student_id);
    const profile = await this.currentProfile();
    await this.logAudit(profile?.workspace_id, "homework_submitted", "tuition_homework_submissions", homework_id, { student_id });
  }

  async reviewSubmission(submission_id: string, feedback: string, status: "reviewed" | "completed"): Promise<void> {
    const sb = await this.sb();
    const profile = await this.currentProfile();
    if (!profile) throw new Error("Unauthorized");
    const { data: updated, error } = await sb
      .from("tuition_homework_submissions")
      .update({ feedback, status, reviewed_at: new Date().toISOString(), reviewed_by: profile.id })
      .eq("id", submission_id)
      .select("homework_id, student_id")
      .single();
    if (error) throw error;
    if (updated) {
      await sb
        .from("tuition_homework_assignments")
        .update({ status })
        .eq("homework_id", updated.homework_id)
        .eq("student_id", updated.student_id);
      await this.notifyParentsOfStudents(
        profile.workspace_id,
        [updated.student_id],
        "homework",
        "Homework reviewed",
        feedback || `Marked as ${status}`,
        { homework_id: updated.homework_id }
      );
    }
    await this.logAudit(profile.workspace_id, "homework_reviewed", "tuition_homework_submissions", submission_id, { status });
  }

  async listProgress(opts?: { student_id?: string }): Promise<ProgressEntry[]> {
    const sb = await this.sb();
    let q = sb.from("tuition_academic_progress").select("*");
    if (opts?.student_id) q = q.eq("student_id", opts.student_id);
    const { data } = await q.order("updated_at", { ascending: false });
    return (data ?? []) as ProgressEntry[];
  }

  async upsertProgress(data: {
    student_id: string;
    subject: string;
    chapter: string;
    topic: string;
    level: ProgressEntry["level"];
    notes?: string;
  }): Promise<void> {
    const sb = await this.sb();
    const profile = await this.currentProfile();
    if (!profile) throw new Error("Unauthorized");
    const { error } = await sb
      .from("tuition_academic_progress")
      .upsert(
        { ...data, workspace_id: profile.workspace_id, updated_by: profile.id, updated_at: new Date().toISOString() },
        { onConflict: "student_id,subject,chapter,topic" }
      );
    if (error) throw error;
    await this.logAudit(profile.workspace_id, "progress_updated", "tuition_academic_progress", data.student_id, {
      subject: data.subject,
      topic: data.topic,
      level: data.level,
    });
  }

  async listTests(opts?: { student_id?: string }): Promise<Test[]> {
    const sb = await this.sb();
    const { data } = await sb.from("tuition_tests").select("*, tuition_classes(name)").order("test_date", { ascending: false });
    let tests = ((data ?? []) as unknown as (Test & { tuition_classes: { name: string } | null })[]).map((t) => {
      const { tuition_classes, ...rest } = t;
      return { ...rest, class_name: tuition_classes?.name ?? undefined };
    });
    if (opts?.student_id) {
      const [{ data: enr }, { data: res }] = await Promise.all([
        sb.from("tuition_class_enrollments").select("class_id").eq("student_id", opts.student_id).is("archived_at", null),
        sb.from("tuition_test_results").select("test_id").eq("student_id", opts.student_id),
      ]);
      const cids = new Set((enr ?? []).map((e) => e.class_id));
      const tids = new Set((res ?? []).map((r) => r.test_id));
      tests = tests.filter((t) => (t.class_id && cids.has(t.class_id)) || tids.has(t.id));
    }
    return tests;
  }

  async createTest(data: TestInput): Promise<Test> {
    const sb = await this.sb();
    const profile = await this.currentProfile();
    if (!profile) throw new Error("Unauthorized");
    const { data: t, error } = await sb
      .from("tuition_tests")
      .insert({ ...data, workspace_id: profile.workspace_id, created_by: profile.id })
      .select("*")
      .single();
    if (error) throw error;
    await this.logAudit(profile.workspace_id, "test_created", "tuition_tests", t.id, { name: t.name });
    return t as Test;
  }

  async getResults(test_id: string): Promise<TestResult[]> {
    const sb = await this.sb();
    const { data } = await sb.from("tuition_test_results").select("*").eq("test_id", test_id);
    return (data ?? []) as TestResult[];
  }

  async setResult(test_id: string, student_id: string, marks: number | null): Promise<void> {
    const sb = await this.sb();
    if (marks !== null) {
      const { data: test } = await sb.from("tuition_tests").select("max_marks").eq("id", test_id).single();
      if (!test) throw new Error("Test not found");
      if (marks < 0 || marks > Number(test.max_marks)) {
        throw new Error(`Marks must be between 0 and ${test.max_marks}`);
      }
    }
    const { error } = await sb
      .from("tuition_test_results")
      .upsert({ test_id, student_id, marks, updated_at: new Date().toISOString() }, { onConflict: "test_id,student_id" });
    if (error) throw error;
  }

  async getStudentResults(student_id: string): Promise<{ test: Test; result: TestResult }[]> {
    const sb = await this.sb();
    const { data } = await sb
      .from("tuition_test_results")
      .select("*, tuition_tests(*)")
      .eq("student_id", student_id)
      .order("updated_at", { ascending: false });
    return ((data ?? []) as unknown as (TestResult & { tuition_tests: Test | null })[])
      .filter((r) => Boolean(r.tuition_tests))
      .map((r) => {
        const { tuition_tests, ...result } = r;
        return { test: tuition_tests!, result };
      });
  }

  async listFeePeriods(opts?: { status?: string; student_id?: string }): Promise<FeePeriod[]> {
    const sb = await this.sb();
    let q = sb.from("tuition_fee_periods").select("*, tuition_students(full_name)");
    if (opts?.status && opts.status !== "all") q = q.eq("status", opts.status);
    if (opts?.student_id) q = q.eq("student_id", opts.student_id);
    const { data: periods } = await q.order("due_date", { ascending: false });

    const periodIds = (periods ?? []).map((p) => p.id);
    const paidByPeriod = new Map<string, number>();
    if (periodIds.length) {
      const { data: payments } = await sb
        .from("tuition_payments")
        .select("fee_period_id, amount")
        .in("fee_period_id", periodIds)
        .eq("verification", "verified");
      for (const p of payments ?? []) {
        if (p.fee_period_id) {
          paidByPeriod.set(p.fee_period_id, (paidByPeriod.get(p.fee_period_id) ?? 0) + Number(p.amount));
        }
      }
    }

    return ((periods ?? []) as unknown as (FeePeriod & { tuition_students: { full_name: string } | null })[]).map((fp) => {
      const { tuition_students, ...rest } = fp;
      const net = Math.max(0, Number(fp.amount) - Number(fp.discount));
      const paid = paidByPeriod.get(fp.id) ?? 0;
      return {
        ...rest,
        amount: Number(fp.amount),
        discount: Number(fp.discount),
        student_name: tuition_students?.full_name ?? undefined,
        paid_amount: paid,
        balance: Math.max(0, net - paid),
      };
    });
  }

  async generateMonthlyFees(month: string): Promise<number> {
    const sb = await this.sb();
    const { data, error } = await sb.rpc("tuition_generate_monthly_fees", { p_month: `${month}-01` });
    if (error) throw error;
    return (data as number) ?? 0;
  }

  async recordPayment(data: PaymentInput, opts?: { as_parent?: boolean }): Promise<Payment> {
    const sb = await this.sb();
    if (opts?.as_parent) {
      if (!data.fee_period_id) {
        throw new Error("Please select a fee period");
      }
      const { data: paymentId, error } = await sb.rpc("tuition_submit_parent_payment", {
        p_fee_period_id: data.fee_period_id,
        p_amount: data.amount,
        p_method: data.method,
        p_paid_on: data.paid_on,
        p_reference: data.reference ?? null,
        p_notes: data.notes ?? null,
      });
      if (error) throw error;
      if (data.proof_path) {
        const profile = await this.currentProfile();
        const { error: proofErr } = await sb.from("tuition_payment_proofs").insert({
          payment_id: paymentId,
          storage_path: data.proof_path,
          content_type: data.proof_content_type ?? null,
          uploaded_by: profile?.id ?? null,
        });
        if (proofErr) throw proofErr;
      }
      const { data: row, error: fetchErr } = await sb.from("tuition_payments").select("*").eq("id", paymentId).single();
      if (fetchErr) throw fetchErr;
      return row as Payment;
    }

    if (!data.fee_period_id) {
      throw new Error("Please select a fee period");
    }
    const { data: paymentId, error } = await sb.rpc("tuition_teacher_record_offline_payment", {
      p_fee_period_id: data.fee_period_id,
      p_amount: data.amount,
      p_method: data.method,
      p_paid_on: data.paid_on,
      p_reference: data.reference ?? null,
      p_notes: data.notes ?? null,
    });
    if (error) throw error;
    const { data: row, error: fetchErr } = await sb.from("tuition_payments").select("*").eq("id", paymentId).single();
    if (fetchErr) throw fetchErr;
    return row as Payment;
  }

  async verifyPayment(payment_id: string, approve: boolean, note?: string): Promise<void> {
    const sb = await this.sb();
    const { error } = await sb.rpc("tuition_teacher_review_payment", {
      p_payment_id: payment_id,
      p_decision: approve ? "verified" : "rejected",
      p_rejection_reason: approve ? null : (note ?? null),
    });
    if (error) throw error;
  }

  async listPayments(opts?: { student_id?: string; verification?: Payment["verification"] }): Promise<Payment[]> {
    const sb = await this.sb();
    let q = sb
      .from("tuition_payments")
      .select("*, tuition_students(full_name), tuition_payment_proofs(storage_path, content_type)");
    if (opts?.student_id) q = q.eq("student_id", opts.student_id);
    if (opts?.verification) q = q.eq("verification", opts.verification);
    const { data } = await q.order("paid_on", { ascending: false });

    type RawPayment = Payment & {
      tuition_students: { full_name: string } | null;
      tuition_payment_proofs: { storage_path: string; content_type: string | null }[] | null;
    };

    return ((data ?? []) as unknown as RawPayment[]).map((p) => {
      const { tuition_students, tuition_payment_proofs, ...rest } = p;
      const proofs: FileRef[] = (tuition_payment_proofs ?? []).map((pr) => ({
        path: pr.storage_path,
        label: pr.storage_path.split("/").pop() ?? "proof",
        type: pr.content_type ?? "application/octet-stream",
      }));
      return {
        ...rest,
        amount: Number(p.amount),
        student_name: tuition_students?.full_name ?? undefined,
        proofs,
      };
    });
  }

  async getStudentFeeSummary(student_id: string) {
    const [periods, payments] = await Promise.all([
      this.listFeePeriods({ student_id }),
      this.listPayments({ student_id, verification: "verified" }),
    ]);
    const total = periods.reduce((a, f) => a + Math.max(0, Number(f.amount) - Number(f.discount)), 0);
    const paid = payments.reduce((a, p) => a + Number(p.amount), 0);
    return { periods, payments, total, paid, balance: Math.max(0, total - paid) };
  }

  async listAnnouncements(): Promise<Announcement[]> {
    const sb = await this.sb();
    const { data } = await sb
      .from("tuition_announcements")
      .select("*, tuition_announcement_targets(class_id, student_id)")
      .order("created_at", { ascending: false });
    return ((data ?? []) as unknown as (Announcement & {
      tuition_announcement_targets: { class_id: string | null; student_id: string | null }[];
    })[]).map((a) => {
      const { tuition_announcement_targets, ...rest } = a;
      return {
        ...rest,
        target_class_ids: tuition_announcement_targets?.filter((t) => t.class_id).map((t) => t.class_id!) ?? [],
        target_student_ids: tuition_announcement_targets?.filter((t) => t.student_id).map((t) => t.student_id!) ?? [],
      };
    });
  }

  async createAnnouncement(data: AnnouncementInput): Promise<Announcement> {
    const sb = await this.sb();
    const profile = await this.currentProfile();
    if (!profile) throw new Error("Unauthorized");
    const { target_class_ids, target_student_ids, ...rest } = data;
    const { data: ann, error } = await sb
      .from("tuition_announcements")
      .insert({ ...rest, workspace_id: profile.workspace_id, created_by: profile.id })
      .select("*")
      .single();
    if (error) throw error;
    const targets = [
      ...(target_class_ids ?? []).map((class_id) => ({ announcement_id: ann.id, class_id, student_id: null })),
      ...(target_student_ids ?? []).map((student_id) => ({ announcement_id: ann.id, class_id: null, student_id })),
    ];
    if (targets.length) await sb.from("tuition_announcement_targets").insert(targets);

    // Emit deduplicated notifications to targeted parents
    let studentTargets: string[] = [];
    if (data.audience === "all") {
      const { data: allStu } = await sb.from("tuition_students").select("id").eq("workspace_id", profile.workspace_id).eq("status", "active");
      studentTargets = (allStu ?? []).map((s) => s.id);
    } else if (data.audience === "classes" && target_class_ids?.length) {
      const { data: enr } = await sb.from("tuition_class_enrollments").select("student_id").in("class_id", target_class_ids).is("archived_at", null);
      studentTargets = (enr ?? []).map((e) => e.student_id);
    } else if (data.audience === "students" && target_student_ids?.length) {
      studentTargets = target_student_ids;
    }
    await this.notifyParentsOfStudents(profile.workspace_id, studentTargets, "announcement", ann.title, ann.body.slice(0, 140), {
      announcement_id: ann.id,
    });
    await this.logAudit(profile.workspace_id, "announcement_published", "tuition_announcements", ann.id, { title: ann.title });
    return ann as Announcement;
  }

  async listLeave(opts?: { status?: LeaveRequest["status"] }): Promise<LeaveRequest[]> {
    const sb = await this.sb();
    let q = sb.from("tuition_leave_requests").select("*, tuition_students(full_name)");
    if (opts?.status) q = q.eq("status", opts.status);
    const { data } = await q.order("created_at", { ascending: false });
    return ((data ?? []) as unknown as (LeaveRequest & { tuition_students: { full_name: string } | null })[]).map((l) => {
      const { tuition_students, ...rest } = l;
      return {
        ...rest,
        student_name: tuition_students?.full_name,
      };
    });
  }

  async createLeave(data: LeaveInput): Promise<LeaveRequest> {
    const sb = await this.sb();
    const profile = await this.currentProfile();
    if (!profile) throw new Error("Unauthorized");
    if (data.end_date < data.start_date) throw new Error("End date must be on or after start date");

    const { data: overlap } = await sb
      .from("tuition_leave_requests")
      .select("id")
      .eq("student_id", data.student_id)
      .in("status", ["pending", "approved"])
      .lte("start_date", data.end_date)
      .gte("end_date", data.start_date);
    if (overlap && overlap.length > 0) {
      throw new Error("An active leave request already overlaps these dates");
    }

    const { data: req, error } = await sb
      .from("tuition_leave_requests")
      .insert({ ...data, workspace_id: profile.workspace_id, submitted_by: profile.id, status: "pending" })
      .select("*")
      .single();
    if (error) throw error;
    await this.logAudit(profile.workspace_id, "leave_requested", "tuition_leave_requests", req.id, { student_id: data.student_id });
    return req as LeaveRequest;
  }

  async reviewLeave(id: string, status: "approved" | "rejected", remarks?: string): Promise<void> {
    const sb = await this.sb();
    const profile = await this.currentProfile();
    if (!profile) throw new Error("Unauthorized");
    const { data: updated, error } = await sb
      .from("tuition_leave_requests")
      .update({ status, teacher_remarks: remarks ?? null, reviewed_at: new Date().toISOString(), reviewed_by: profile.id })
      .eq("id", id)
      .select("student_id, start_date, end_date")
      .single();
    if (error) throw error;
    if (updated) {
      await this.notifyParentsOfStudents(
        profile.workspace_id,
        [updated.student_id],
        "leave",
        `Leave ${status}`,
        remarks || `${updated.start_date} to ${updated.end_date}`,
        { leave_id: id }
      );
    }
    await this.logAudit(profile.workspace_id, status === "approved" ? "leave_approved" : "leave_rejected", "tuition_leave_requests", id);
  }

  async listNotifications(): Promise<AppNotification[]> {
    const sb = await this.sb();
    const { data } = await sb.from("tuition_notifications").select("*").order("created_at", { ascending: false }).limit(30);
    return (data ?? []) as AppNotification[];
  }

  async markNotificationRead(id: string): Promise<void> {
    const sb = await this.sb();
    await sb.from("tuition_notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
  }
}
