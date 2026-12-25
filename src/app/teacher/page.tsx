import Link from "next/link";
import { getRepo, isDemoMode } from "@/lib/data";
import { getSessionUser } from "@/lib/auth/session";
import { Heart, Sparkle, StatCard, Badge, SectionHeader, EmptyState, Avatar } from "@/components/ui/primitives";
import { QuickActions } from "@/components/features/quick-actions";
import { DashboardGreeting } from "@/components/features/dashboard-greeting";
import { ActivityFeed } from "@/components/features/activity-feed";
import {
  AlertTriangle,
  CalendarCheck,
  ClipboardList,
  Coins,
  GraduationCap,
  HandHeart,
  Users,
  UserCheck,
} from "lucide-react";
import { formatDate, inr, todayISO } from "@/lib/utils";

export const metadata = { title: "Dashboard" };

const actionLabels: Record<string, string> = {
  attendance_marked: "Marked attendance",
  homework_created: "Created homework",
  payment_submitted: "Payment submitted",
  payment_recorded: "Recorded payment",
  payment_verified: "Verified payment",
  lesson_recorded: "Recorded lesson",
  announcement_published: "Published announcement",
  test_created: "Created test",
  student_created: "Added student",
  parent_invited: "Invited parent",
  leave_requested: "Leave requested",
  leave_approved: "Approved leave",
  leave_rejected: "Rejected leave",
  homework_submitted: "Homework submitted",
  homework_reviewed: "Reviewed homework",
  marks_entered: "Entered marks",
  fees_generated: "Generated monthly fees",
  progress_updated: "Updated progress",
  group_created: "Created group",
};

export default async function TeacherDashboard() {
  const user = await getSessionUser();
  const repo = await getRepo();
  const [stats, activity, upcoming, students] = await Promise.all([
    repo.getDashboardStats(),
    repo.getRecentActivity(),
    repo.getUpcoming(),
    repo.listStudents(),
  ]);

  const hasData = students.length > 0;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* ---- Hero card (dark card + quarter circle + sparkle from reference) ---- */}
      <section className="surface-cocoa relative overflow-hidden p-5 sm:p-7">
        <div
          className="quarter-circle -right-16 -top-20 size-56 bg-rose/90"
          aria-hidden
        />
        <div className="quarter-circle -right-6 top-16 size-28 bg-blush/70" aria-hidden />
        <Sparkle className="right-24 top-8 text-white/90" size={20} />
        <Sparkle className="right-12 bottom-14 text-white/70" size={14} />
        <Heart className="absolute left-5 top-5 text-rose-soft/80" size={16} />

        <div className="relative max-w-md">
          <p className="text-[0.66rem] font-bold uppercase tracking-[0.22em] text-almond/60">
            {formatDate(todayISO())}
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-semibold leading-tight text-almond-light">
            <DashboardGreeting name={user?.full_name ?? ""} />
          </h1>
          <p className="mt-2 text-sm text-almond/75">
            {hasData
              ? `${stats.total_students} active students · ${stats.leave_pending} leave request${stats.leave_pending === 1 ? "" : "s"} waiting`
              : "Add your first student to get started"}
          </p>
          {!hasData && (
            <Link href="/teacher/students" className="btn-primary mt-4 inline-flex">
              Add student
            </Link>
          )}
        </div>
      </section>

      {/* ---- Stats grid ---- */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" aria-label="Key figures">
        <StatCard
          label="Active students"
          value={stats.total_students}
          hint={`${stats.total_parents} parents`}
          icon={<Users size={19} />}
          tone="almond"
        />
        <StatCard
          label="Present today"
          value={stats.present_today}
          hint={`${stats.absent_today} absent · ${stats.late_today} late`}
          icon={<UserCheck size={19} />}
          tone="rose"
        />
        <StatCard
          label="Attendance rate"
          value={stats.attendance_pct === null ? "—" : `${stats.attendance_pct}%`}
          hint="All recorded sessions"
          icon={<CalendarCheck size={19} />}
          tone="blush"
        />
        <StatCard
          label="Fees collected"
          value={inr(stats.fees_collected)}
          hint={`${inr(stats.fees_pending)} pending`}
          icon={<Coins size={19} />}
          tone="almond"
        />
        <StatCard
          label="Homework pending"
          value={stats.homework_pending}
          hint="Awaiting submissions"
          icon={<ClipboardList size={19} />}
          tone="almond"
        />
        <StatCard
          label="Upcoming tests"
          value={stats.upcoming_tests}
          hint="Scheduled"
          icon={<GraduationCap size={19} />}
          tone="blush"
        />
        <StatCard
          label="Leave requests"
          value={stats.leave_pending}
          hint="Awaiting approval"
          icon={<HandHeart size={19} />}
          tone="rose"
        />
        <StatCard
          label="Needs attention"
          value={stats.attention_count}
          hint="Low attendance · overdue fees"
          icon={<AlertTriangle size={19} />}
          tone="cocoa"
        />
      </section>

      {/* ---- Quick actions (circular icon row from reference) ---- */}
      <QuickActions />

      {/* ---- Activity + upcoming ---- */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section>
          <SectionHeader title="Recent activity" eyebrow="Live from database" />
          <ActivityFeed items={activity.map((a) => ({ ...a, label: actionLabels[a.action] ?? a.action.replaceAll("_", " ") }))} />
        </section>

        <section className="space-y-5">
          <div>
            <SectionHeader title="Upcoming tests" action={<Link href="/teacher/tests" className="text-xs font-bold uppercase tracking-widest text-cocoa-soft hover:text-cocoa">All</Link>} />
            {upcoming.tests.length === 0 ? (
              <p className="surface-card px-4 py-5 text-sm text-cocoa-muted">No upcoming tests.</p>
            ) : (
              <ul className="space-y-2.5">
                {upcoming.tests.map((t) => (
                  <li key={t.id} className="surface-card flex items-center justify-between gap-3 px-4 py-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-cocoa">{t.name}</p>
                      <p className="text-xs text-cocoa-muted">{t.subject} · {t.class_name ?? "All"}</p>
                    </div>
                    <Badge tone="rose">{formatDate(t.test_date)}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <SectionHeader title="Homework due soon" action={<Link href="/teacher/homework" className="text-xs font-bold uppercase tracking-widest text-cocoa-soft hover:text-cocoa">All</Link>} />
            {upcoming.homework.length === 0 ? (
              <p className="surface-card px-4 py-5 text-sm text-cocoa-muted">No homework due.</p>
            ) : (
              <ul className="space-y-2.5">
                {upcoming.homework.map((h) => (
                  <li key={h.id} className="surface-card flex items-center justify-between gap-3 px-4 py-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-cocoa">{h.subject}{h.chapter ? ` · ${h.chapter}` : ""}</p>
                      <p className="text-xs text-cocoa-muted">{h.class_name ?? "All"} · due {formatDate(h.due_date)}</p>
                    </div>
                    <Badge tone={h.due_date < todayISO() ? "cocoa" : "almond"}>
                      {h.submitted_count ?? 0}/{h.assigned_count ?? 0}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {upcoming.leave.length > 0 && (
            <div>
              <SectionHeader title="Leave requests" action={<Link href="/teacher/leave" className="text-xs font-bold uppercase tracking-widest text-cocoa-soft hover:text-cocoa">All</Link>} />
              <ul className="space-y-2.5">
                {upcoming.leave.map((l) => (
                  <li key={l.id} className="surface-card flex items-center justify-between gap-3 px-4 py-3.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={l.student_name ?? "?"} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-cocoa">{l.student_name}</p>
                        <p className="text-xs text-cocoa-muted">{formatDate(l.start_date)} → {formatDate(l.end_date)}</p>
                      </div>
                    </div>
                    <Badge tone="warning">{l.status}</Badge>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      {isDemoMode() && (
        <p className="pb-2 text-center text-[0.7rem] text-cocoa-muted">
          Development preview · every figure above is computed from the sample dataset, not hardcoded.
        </p>
      )}
    </div>
  );
}
