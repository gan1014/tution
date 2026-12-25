"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo, Monogram } from "@/components/brand/logo";
import { DemoBanner } from "@/components/layout/demo-banner";
import { useI18n } from "@/components/providers/i18n-provider";
import { Avatar } from "@/components/ui/primitives";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/lib/types";
import {
  Bell,
  CalendarCheck,
  ChevronRight,
  ClipboardList,
  Coins,
  FileBarChart,
  GraduationCap,
  HandHeart,
  Home,
  Languages,
  LayoutGrid,
  LogOut,
  Megaphone,
  MoreHorizontal,
  NotebookPen,
  Settings,
  Target,
  Users,
} from "lucide-react";
import { useState, type ReactNode } from "react";

interface NavItem {
  href: string;
  labelKey: string;
  icon: ReactNode;
  primary?: boolean;
}

const teacherNav: NavItem[] = [
  { href: "/teacher", labelKey: "nav.dashboard", icon: <Home size={20} />, primary: true },
  { href: "/teacher/students", labelKey: "nav.students", icon: <Users size={20} />, primary: true },
  { href: "/teacher/attendance", labelKey: "nav.attendance", icon: <CalendarCheck size={20} />, primary: true },
  { href: "/teacher/homework", labelKey: "nav.homework", icon: <ClipboardList size={20} />, primary: true },
];

const teacherMore: NavItem[] = [
  { href: "/teacher/parents", labelKey: "nav.parents", icon: <HandHeart size={20} /> },
  { href: "/teacher/groups", labelKey: "nav.groups", icon: <LayoutGrid size={20} /> },
  { href: "/teacher/lessons", labelKey: "nav.lessons", icon: <NotebookPen size={20} /> },
  { href: "/teacher/progress", labelKey: "nav.progress", icon: <Target size={20} /> },
  { href: "/teacher/tests", labelKey: "nav.tests", icon: <GraduationCap size={20} /> },
  { href: "/teacher/fees", labelKey: "nav.fees", icon: <Coins size={20} /> },
  { href: "/teacher/announcements", labelKey: "nav.announcements", icon: <Megaphone size={20} /> },
  { href: "/teacher/leave", labelKey: "nav.leave", icon: <CalendarCheck size={20} /> },
  { href: "/teacher/reports", labelKey: "nav.reports", icon: <FileBarChart size={20} /> },
  { href: "/teacher/settings", labelKey: "nav.settings", icon: <Settings size={20} /> },
];

const parentNav: NavItem[] = [
  { href: "/parent", labelKey: "nav.home", icon: <Home size={20} />, primary: true },
  { href: "/parent/homework", labelKey: "nav.homework", icon: <ClipboardList size={20} />, primary: true },
  { href: "/parent/fees", labelKey: "nav.fees", icon: <Coins size={20} />, primary: true },
  { href: "/parent/notices", labelKey: "nav.announcements", icon: <Megaphone size={20} />, primary: true },
];

const parentMore: NavItem[] = [
  { href: "/parent/leave", labelKey: "nav.leave", icon: <CalendarCheck size={20} /> },
  { href: "/parent/messages", labelKey: "parent.contactTeacher", icon: <Megaphone size={20} /> },
  { href: "/parent/settings", labelKey: "nav.settings", icon: <Settings size={20} /> },
];

export function AppShell({
  user,
  children,
  title,
}: {
  user: SessionUser;
  children: ReactNode;
  title?: string;
}) {
  const pathname = usePathname();
  const { t, locale, setLocale } = useI18n();
  const [moreOpen, setMoreOpen] = useState(false);
  const isTeacher = user.role === "teacher";
  const primary = isTeacher ? teacherNav : parentNav;
  const extras = isTeacher ? teacherMore : parentMore;

  const isActive = (href: string) => (href === "/teacher" || href === "/parent" ? pathname === href : pathname.startsWith(href));
  const moreActive = extras.some((i) => isActive(i.href));

  const pageTitle = title ?? t(primary.find((i) => isActive(i.href))?.labelKey ?? (isTeacher ? "nav.dashboard" : "nav.home"));

  return (
    <div className="min-h-dvh bg-blush">
      <DemoBanner />

      <div className="mx-auto flex w-full max-w-6xl">
        {/* ---------- Desktop sidebar ---------- */}
        <aside className="no-print sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-1 p-4 lg:flex">
          <div className="mb-4 px-2 pt-2">
            <Link href={isTeacher ? "/teacher" : "/parent"} aria-label="Home">
              <Logo size="sm" />
            </Link>
          </div>
          {[...primary, ...extras].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-pill px-4 py-2.5 text-sm font-medium transition-all",
                isActive(item.href) ? "bg-cocoa text-almond-light shadow-card" : "text-cocoa hover:bg-white/55"
              )}
            >
              {item.icon}
              {t(item.labelKey)}
            </Link>
          ))}
          <div className="mt-auto space-y-1">
            <button
              onClick={() => setLocale(locale === "en" ? "ta" : "en")}
              className="flex w-full items-center gap-3 rounded-pill px-4 py-2.5 text-sm font-medium text-cocoa hover:bg-white/55"
            >
              <Languages size={20} />
              {locale === "en" ? "தமிழ்" : "English"}
            </button>
            <form action="/logout" method="post">
              <button className="flex w-full items-center gap-3 rounded-pill px-4 py-2.5 text-sm font-medium text-cocoa hover:bg-white/55">
                <LogOut size={20} />
                {t("common.logout")}
              </button>
            </form>
            <div className="mt-2 flex items-center gap-3 rounded-card bg-white/55 p-3">
              <Avatar name={user.full_name} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-cocoa">{user.full_name}</p>
                <p className="text-[0.68rem] uppercase tracking-wider text-cocoa-muted">{t(isTeacher ? "auth.teacherLogin" : "auth.parentLogin")}</p>
              </div>
            </div>
          </div>
        </aside>

        {/* ---------- Main column ---------- */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile / tablet top bar */}
          <header className="no-print sticky top-0 z-40 flex items-center justify-between gap-3 px-4 py-3 backdrop-blur-sm bg-blush/85 lg:py-4">
            <div className="flex min-w-0 items-center gap-3">
              <Link href={isTeacher ? "/teacher" : "/parent"} className="lg:hidden" aria-label="Home">
                <Avatar name={user.full_name} size="sm" />
              </Link>
              <Link href={isTeacher ? "/teacher" : "/parent"} className="hidden lg:block">
                <Logo size="sm" />
              </Link>
              <span className="hidden truncate text-sm font-medium text-cocoa-soft lg:hidden sm:inline">{pageTitle}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setLocale(locale === "en" ? "ta" : "en")}
                className="btn-icon bg-white/60 text-cocoa hover:bg-white"
                aria-label={t("common.language")}
                title={t("common.language")}
              >
                <Languages size={18} />
              </button>
              <Link href={`${isTeacher ? "/teacher" : "/parent"}#notifications`} className="btn-icon relative bg-white/60 text-cocoa hover:bg-white" aria-label={t("common.notifications")}>
                <Bell size={18} />
                <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-rose ring-2 ring-blush" />
              </Link>
              <Link href={isTeacher ? "/teacher/settings" : "/parent/settings"} className="btn-icon bg-cocoa text-almond-light hover:bg-cocoa-soft lg:hidden" aria-label={t("common.settings")}>
                <Settings size={18} />
              </Link>
            </div>
          </header>

          <main className="flex-1 px-4 pb-32 lg:px-8 lg:pb-10">{children}</main>
        </div>
      </div>

      {/* ---------- Mobile bottom nav (pill bar) ---------- */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-40 lg:hidden" aria-label="Primary">
        <div className="mx-3 mb-3 rounded-sheet border border-white/60 bg-almond-light/95 shadow-lift backdrop-blur safe-bottom">
          <ul className="flex items-stretch justify-around px-2 py-2">
            {primary.map((item) => (
              <li key={item.href} className="flex-1">
                <Link
                  href={item.href}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-2xl px-1 py-1.5 text-[0.62rem] font-semibold transition-colors",
                    isActive(item.href) ? "text-cocoa" : "text-cocoa-muted"
                  )}
                  aria-current={isActive(item.href) ? "page" : undefined}
                >
                  <span className={cn("flex size-10 items-center justify-center rounded-full transition-all", isActive(item.href) ? "bg-rose text-cocoa shadow-pill" : "bg-transparent")}>
                    {item.icon}
                  </span>
                  {t(item.labelKey)}
                </Link>
              </li>
            ))}
            <li className="flex-1">
              <button
                onClick={() => setMoreOpen(true)}
                className={cn(
                  "flex w-full flex-col items-center gap-1 rounded-2xl px-1 py-1.5 text-[0.62rem] font-semibold transition-colors",
                  moreActive ? "text-cocoa" : "text-cocoa-muted"
                )}
                aria-expanded={moreOpen}
              >
                <span className={cn("flex size-10 items-center justify-center rounded-full transition-all", moreActive ? "bg-rose text-cocoa shadow-pill" : "bg-transparent")}>
                  <MoreHorizontal size={20} />
                </span>
                {t("nav.more")}
              </button>
            </li>
          </ul>
        </div>
      </nav>

      {/* ---------- "More" sheet — circular icon grid from reference ---------- */}
      <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} title={t("nav.more")}>
        <div className="grid grid-cols-3 gap-4 pb-2 sm:grid-cols-4">
          {extras.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMoreOpen(false)}
              className="group flex flex-col items-center gap-2 text-center"
            >
              <span
                className={cn(
                  "flex size-16 items-center justify-center rounded-full border-2 border-white/70 transition-all group-active:scale-95",
                  isActive(item.href) ? "bg-rose text-cocoa shadow-pill" : "bg-cocoa text-almond-light"
                )}
              >
                {item.icon}
              </span>
              <span className="text-[0.7rem] font-semibold leading-tight text-cocoa">{t(item.labelKey)}</span>
            </Link>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between rounded-card bg-white/60 p-4">
          <div className="flex items-center gap-3">
            <Monogram size={44} />
            <div>
              <p className="text-sm font-semibold text-cocoa">{user.full_name}</p>
              <p className="text-xs text-cocoa-muted">{t(isTeacher ? "auth.teacherLogin" : "auth.parentLogin")}</p>
            </div>
          </div>
          <form action="/logout" method="post">
            <button className="btn-ghost text-sm" aria-label={t("common.logout")}>
              <LogOut size={16} />
            </button>
          </form>
        </div>
        <Link
          href={isTeacher ? "/teacher/settings" : "/parent/settings"}
          onClick={() => setMoreOpen(false)}
          className="mt-3 flex items-center justify-between rounded-card bg-white/60 px-4 py-3.5 text-sm font-medium text-cocoa"
        >
          {t("common.settings")}
          <ChevronRight size={16} />
        </Link>
      </Sheet>

      {/* Decorative corner sparkle */}
      <SparkleCorner />
    </div>
  );
}

function SparkleCorner() {
  return (
    <svg className="pointer-events-none fixed right-6 top-24 hidden text-white/70 xl:block" width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 0c.6 6.2 5.2 11.4 12 12-6.8.6-11.4 5.8-12 12-.6-6.2-5.2-11.4-12-12C6.8 11.4 11.4 6.2 12 0Z" />
    </svg>
  );
}
