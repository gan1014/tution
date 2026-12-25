"use client";

import Link from "next/link";
import { useT } from "@/components/providers/i18n-provider";
import { SectionHeader } from "@/components/ui/primitives";
import {
  CalendarCheck,
  ClipboardList,
  Coins,
  GraduationCap,
  Megaphone,
  NotebookPen,
  Plus,
  UserPlus,
} from "lucide-react";

const actions = [
  { href: "/teacher/students", labelKey: "students.add", icon: <UserPlus size={22} /> },
  { href: "/teacher/attendance", labelKey: "att.mark", icon: <CalendarCheck size={22} /> },
  { href: "/teacher/lessons", labelKey: "lessons.add", icon: <NotebookPen size={22} /> },
  { href: "/teacher/homework", labelKey: "hw.assign", icon: <ClipboardList size={22} /> },
  { href: "/teacher/tests", labelKey: "tests.create", icon: <GraduationCap size={22} /> },
  { href: "/teacher/fees", labelKey: "fees.record", icon: <Coins size={22} /> },
  { href: "/teacher/announcements", labelKey: "ann.create", icon: <Megaphone size={22} /> },
];

/** Circular quick-action row — matches the icon grid in the reference art. */
export function QuickActions() {
  const t = useT();
  return (
    <section>
      <SectionHeader title={t("dash.quickActions")} eyebrow="One tap" />
      <div className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 lg:grid-cols-7">
        {actions.map((a) => (
          <Link key={a.href} href={a.href} className="group flex w-20 shrink-0 flex-col items-center gap-2 text-center sm:w-auto">
            <span className="flex size-16 items-center justify-center rounded-full border-2 border-white/70 bg-cocoa text-almond-light shadow-card transition-all group-hover:-translate-y-0.5 group-hover:shadow-lift group-active:scale-95">
              {a.icon}
            </span>
            <span className="text-[0.68rem] font-semibold leading-tight text-cocoa">{t(a.labelKey)}</span>
          </Link>
        ))}
        <Link href="/teacher/groups" className="group flex w-20 shrink-0 flex-col items-center gap-2 text-center sm:w-auto">
          <span className="flex size-16 items-center justify-center rounded-full border-2 border-white/70 bg-rose text-cocoa shadow-pill transition-all group-hover:-translate-y-0.5 group-active:scale-95">
            <Plus size={22} />
          </span>
          <span className="text-[0.68rem] font-semibold leading-tight text-cocoa">{t("groups.add")}</span>
        </Link>
      </div>
    </section>
  );
}
