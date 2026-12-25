"use client";

import Link from "next/link";
import { useState } from "react";
import { useT } from "@/components/providers/i18n-provider";
import { Avatar, Badge, Heart, ProgressBar, SectionHeader, Sparkle } from "@/components/ui/primitives";
import { cn, formatDate, inr, todayISO } from "@/lib/utils";
import { whatsappLink } from "@/lib/utils";
import type { Announcement, Homework, LeaveRequest, Student } from "@/lib/types";
import {
  Bell,
  CalendarCheck,
  ChevronRight,
  ClipboardList,
  Coins,
  HandHeart,
  Megaphone,
  Send,
} from "lucide-react";

interface ChildHomeSummary {
  childId: string;
  attendance: { date: string; status: string }[];
  feeBalance: number;
  feeTotal: number;
  feePaid: number;
  homework: Homework[];
}

export function ParentHomeClient(props: {
  user: { full_name: string };
  children: Student[];
  primaryId: string;
  perChild: ChildHomeSummary[];
  leave: LeaveRequest[];
  announcements: Announcement[];
}) {
  const t = useT();
  const { children } = props;
  const [activeChild, setActiveChild] = useState(props.primaryId);
  const child = children.find((c) => c.id === activeChild) ?? children[0];
  const summary = props.perChild.find((x) => x.childId === child.id) ?? props.perChild[0];

  const att = summary?.attendance ?? [];
  const present = att.filter((a) => a.status === "present" || a.status === "late").length;
  const attPct = att.length ? Math.round((present / att.length) * 100) : null;
  const today = todayISO();
  const dueHomework = (summary?.homework ?? []).filter((h) => h.due_date >= today).slice(0, 3);
  const feeBalance = summary?.feeBalance ?? 0;
  const feePaid = summary?.feePaid ?? 0;
  const pendingLeave = props.leave.filter((l) => l.status === "pending");
  const wa = whatsappLink(process.env.NEXT_PUBLIC_TEACHER_WHATSAPP, "Hello Teacher, I have a question about my child's tuition.");

  const firstName = props.user.full_name.split(" ")[0];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Greeting hero */}
      <section className="surface-cocoa relative overflow-hidden p-5 sm:p-7">
        <div className="quarter-circle -right-14 -top-16 size-48 bg-rose/90" aria-hidden />
        <div className="quarter-circle right-16 top-24 size-16 bg-blush/70" aria-hidden />
        <Sparkle className="right-24 top-10 text-white/90" size={18} />
        <Heart className="absolute left-5 top-5 text-rose-soft" size={15} />
        <div className="relative max-w-sm">
          <p className="text-[0.66rem] font-bold uppercase tracking-[0.22em] text-almond/60">{formatDate(today)}</p>
          <h1 className="mt-2 font-display text-3xl font-semibold leading-tight text-almond-light">
            {t("parent.welcome")}, {firstName} <span className="text-rose-soft">♥</span>
          </h1>
          <p className="mt-1.5 text-sm text-almond/75">
            {children.length > 1 ? `${children.length} ${t("parents.children").toLowerCase()}` : child.full_name}
          </p>
        </div>
      </section>

      {/* Child selector — pill chips */}
      {children.length > 1 && (
        <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="tablist" aria-label={t("parent.selectChild")}>
          {children.map((c) => (
            <button
              key={c.id}
              role="tab"
              aria-selected={c.id === activeChild}
              onClick={() => setActiveChild(c.id)}
              className={cn(
                "flex shrink-0 items-center gap-2.5 rounded-pill border-2 py-1.5 pl-1.5 pr-4 transition-all",
                c.id === activeChild ? "border-cocoa bg-cocoa text-almond-light shadow-card" : "border-white/70 bg-white/60 text-cocoa"
              )}
            >
              <Avatar name={c.full_name} size="sm" className={c.id === activeChild ? "border-almond/40" : ""} />
              <span className="text-left">
                <span className="block text-sm font-semibold leading-tight">{c.full_name.split(" ")[0]}</span>
                <span className={cn("block text-[0.62rem]", c.id === activeChild ? "text-almond/70" : "text-cocoa-muted")}>
                  {c.standard ? `Std ${c.standard}` : ""}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Summary tiles */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Link href={`/parent/child/${child.id}?tab=attendance`} className="surface-card p-4 transition hover:-translate-y-0.5">
          <span className="flex size-9 items-center justify-center rounded-full bg-blush text-cocoa"><CalendarCheck size={17} /></span>
          <p className="mt-2.5 text-[0.64rem] font-bold uppercase tracking-[0.16em] text-cocoa-muted">{t("parent.attendance")}</p>
          <p className="font-display text-3xl font-semibold text-cocoa">{attPct ?? "—"}%</p>
          <p className="text-xs text-cocoa-muted">{att.length} {t("common.total").toLowerCase()}</p>
        </Link>
        <Link href="/parent/fees" className="surface-card p-4 transition hover:-translate-y-0.5">
          <span className="flex size-9 items-center justify-center rounded-full bg-rose/25 text-cocoa"><Coins size={17} /></span>
          <p className="mt-2.5 text-[0.64rem] font-bold uppercase tracking-[0.16em] text-cocoa-muted">{t("common.balance")}</p>
          <p className="font-display text-3xl font-semibold text-cocoa">{inr(feeBalance)}</p>
          <p className="text-xs text-cocoa-muted">{inr(feePaid)} {t("common.paid").toLowerCase()}</p>
        </Link>
        <Link href="/parent/homework" className="surface-card p-4 transition hover:-translate-y-0.5">
          <span className="flex size-9 items-center justify-center rounded-full bg-blush text-cocoa"><ClipboardList size={17} /></span>
          <p className="mt-2.5 text-[0.64rem] font-bold uppercase tracking-[0.16em] text-cocoa-muted">{t("parent.homework")}</p>
          <p className="font-display text-3xl font-semibold text-cocoa">{dueHomework.length}</p>
          <p className="text-xs text-cocoa-muted">{t("hw.due")}</p>
        </Link>
        <Link href="/parent/leave" className="surface-card p-4 transition hover:-translate-y-0.5">
          <span className="flex size-9 items-center justify-center rounded-full bg-rose/25 text-cocoa"><HandHeart size={17} /></span>
          <p className="mt-2.5 text-[0.64rem] font-bold uppercase tracking-[0.16em] text-cocoa-muted">{t("parent.leave")}</p>
          <p className="font-display text-3xl font-semibold text-cocoa">{pendingLeave.length}</p>
          <p className="text-xs text-cocoa-muted">{t("leave.pending")}</p>
        </Link>
      </section>

      {/* Attendance strip — last sessions */}
      <section>
        <SectionHeader
          title={t("parent.attendance")}
          action={<Link href={`/parent/child/${child.id}?tab=attendance`} className="text-xs font-bold uppercase tracking-widest text-cocoa-soft">{t("common.view")}</Link>}
        />
        {att.length === 0 ? (
          <p className="surface-card px-4 py-5 text-sm text-cocoa-muted">{t("att.empty")}</p>
        ) : (
          <div className="surface-card overflow-x-auto p-4">
            <div className="flex gap-2.5">
              {att.slice(0, 14).reverse().map((a) => (
                <div key={a.date} className="flex shrink-0 flex-col items-center gap-1.5">
                  <span
                    className={cn(
                      "flex size-9 items-center justify-center rounded-full border-2 text-[0.6rem] font-bold uppercase",
                      a.status === "present" && "border-[#AFCB9F] bg-[#D9EAD3] text-cocoa",
                      a.status === "late" && "border-[#EFCB95] bg-[#FCE8CD] text-cocoa",
                      a.status === "absent" && "border-rose bg-rose/40 text-cocoa",
                      a.status === "leave" && "border-white bg-blush text-cocoa"
                    )}
                    title={t(`att.${a.status}`)}
                  >
                    {a.status === "present" ? "✓" : a.status === "late" ? "L" : a.status === "absent" ? "✕" : "§"}
                  </span>
                  <span className="text-[0.58rem] text-cocoa-muted">{a.date.slice(8)}/{a.date.slice(5, 7)}</span>
                </div>
              ))}
            </div>
            <div className="mt-3">
              <ProgressBar value={attPct ?? 0} label={t("parent.thisMonth")} />
            </div>
          </div>
        )}
      </section>

      {/* Homework due */}
      <section>
        <SectionHeader title={t("parent.homework")} action={<Link href="/parent/homework" className="text-xs font-bold uppercase tracking-widest text-cocoa-soft">{t("common.view")}</Link>} />
        {dueHomework.length === 0 ? (
          <p className="surface-card px-4 py-5 text-sm text-cocoa-muted">{t("hw.empty")}</p>
        ) : (
          <ul className="space-y-2.5">
            {dueHomework.map((h) => (
              <li key={h.id} className="surface-card flex items-center gap-3 px-4 py-3.5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-blush text-cocoa"><ClipboardList size={17} /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-cocoa">{h.subject}{h.chapter ? ` · ${h.chapter}` : ""}</p>
                  <p className="text-xs text-cocoa-muted">{t("hw.due")} {formatDate(h.due_date)}</p>
                </div>
                <ChevronRight size={16} className="text-cocoa-muted" />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Notices */}
      <section>
        <SectionHeader title={t("parent.notices")} action={<Link href="/parent/notices" className="text-xs font-bold uppercase tracking-widest text-cocoa-soft">{t("common.view")}</Link>} />
        {props.announcements.length === 0 ? (
          <p className="surface-card px-4 py-5 text-sm text-cocoa-muted">{t("ann.empty")}</p>
        ) : (
          <ul className="space-y-2.5">
            {props.announcements.slice(0, 3).map((a) => (
              <li key={a.id} className="surface-card px-4 py-3.5">
                <div className="flex items-center gap-2">
                  <Badge tone={a.kind === "fee_reminder" ? "warning" : a.kind === "holiday" ? "rose" : "blush"}>{t(`ann.${a.kind}`)}</Badge>
                  <time className="text-[0.62rem] text-cocoa-muted">{formatDate(a.created_at.slice(0, 10))}</time>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-cocoa">{a.title}</p>
                <p className="mt-0.5 line-clamp-2 text-xs text-cocoa-muted">{a.body}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Contact teacher */}
      {wa && (
        <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-primary flex w-full">
          <Send size={17} /> {t("wa.contact")}
        </a>
      )}
      <div className="flex items-center justify-center gap-1.5 pb-2 text-[0.68rem] text-cocoa-muted">
        <Megaphone size={12} /> {t("parent.contactTeacher")}
        <Bell size={12} className="ml-2" />
      </div>
    </div>
  );
}
