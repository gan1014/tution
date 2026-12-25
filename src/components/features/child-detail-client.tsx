"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/providers/i18n-provider";
import { Avatar, Badge, EmptyState, ProgressBar, SectionHeader } from "@/components/ui/primitives";
import { cn, formatDate, inr, levelValue } from "@/lib/utils";
import type { FeePeriod, Homework, Lesson, Payment, ProgressEntry, Student, Test, TestResult } from "@/lib/types";
import { ArrowLeft, CalendarCheck, ClipboardList } from "lucide-react";

type Tab = "overview" | "attendance" | "lessons" | "homework" | "progress" | "tests" | "fees";

export function ChildDetailClient(props: {
  child: Student;
  initialTab: Tab;
  attendance: { date: string; status: string }[];
  feeSummary: { periods: FeePeriod[]; payments: Payment[]; total: number; paid: number; balance: number };
  results: { test: Test; result: TestResult }[];
  progress: ProgressEntry[];
  lessons: Lesson[];
  homework: Homework[];
}) {
  const t = useT();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(props.initialTab);
  const { child } = props;

  const tabs: Tab[] = ["overview", "attendance", "lessons", "homework", "progress", "tests", "fees"];
  const labelKey: Record<Tab, string> = {
    overview: "parent.overview",
    attendance: "parent.attendance",
    lessons: "parent.lessons",
    homework: "parent.homework",
    progress: "parent.progress",
    tests: "parent.tests",
    fees: "parent.fees",
  };

  const att = props.attendance;
  const present = att.filter((a) => a.status === "present" || a.status === "late").length;
  const absent = att.filter((a) => a.status === "absent").length;
  const attPct = att.length ? Math.round((present / att.length) * 100) : null;

  const attTone: Record<string, string> = {
    present: "bg-[#D9EAD3] border-[#AFCB9F]",
    late: "bg-[#FCE8CD] border-[#EFCB95]",
    absent: "bg-rose/40 border-rose",
    leave: "bg-blush border-white",
  };

  const go = (next: Tab) => {
    setTab(next);
    router.replace(`/parent/child/${child.id}?tab=${next}`, { scroll: false });
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <button onClick={() => router.back()} className="inline-flex items-center gap-1.5 text-sm font-semibold text-cocoa-soft hover:text-cocoa">
        <ArrowLeft size={16} /> {t("nav.home")}
      </button>

      {/* Child hero */}
      <section className="surface-card relative overflow-hidden p-5 sm:p-6">
        <div className="quarter-circle -right-12 -top-12 size-40 bg-rose/35" aria-hidden />
        <div className="relative flex items-center gap-4">
          <Avatar name={child.full_name} size="lg" />
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-semibold text-cocoa">{child.full_name}</h1>
            <p className="text-sm text-cocoa-muted">
              {child.standard ? `Std ${child.standard}` : ""}
              {child.school ? ` · ${child.school}` : ""}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {attPct !== null && <Badge tone={attPct >= 75 ? "success" : "rose"}>{attPct}% {t("att.percentage")}</Badge>}
              <Badge tone="almond">{inr(child.monthly_fee)}/mo</Badge>
            </div>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="tablist">
        {tabs.map((tb) => (
          <button
            key={tb}
            role="tab"
            aria-selected={tab === tb}
            onClick={() => go(tb)}
            className={cn(
              "shrink-0 rounded-pill px-4 py-2 text-xs font-bold uppercase tracking-wider transition-all",
              tab === tb ? "bg-cocoa text-almond-light shadow-card" : "bg-white/65 text-cocoa"
            )}
          >
            {t(labelKey[tb])}
          </button>
        ))}
      </div>

      {/* Overview */}
      {tab === "overview" && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="surface-card p-4 text-center">
              <p className="eyebrow">{t("att.present")}</p>
              <p className="font-display text-2xl font-semibold text-cocoa">{present}</p>
            </div>
            <div className="surface-card p-4 text-center">
              <p className="eyebrow">{t("att.absent")}</p>
              <p className="font-display text-2xl font-semibold text-cocoa">{absent}</p>
            </div>
            <div className="rounded-card border border-rose/40 bg-rose/15 p-4 text-center shadow-card">
              <p className="eyebrow">{t("common.balance")}</p>
              <p className="font-display text-2xl font-semibold text-cocoa">{inr(props.feeSummary.balance)}</p>
            </div>
          </div>
          {attPct !== null && (
            <div className="surface-card p-4">
              <ProgressBar value={attPct} label={t("dash.attendanceRate")} />
            </div>
          )}
          <SectionHeader title={t("parent.lessons")} />
          {props.lessons[0] ? (
            <article className="surface-card p-4">
              <div className="flex items-center gap-2">
                <Badge tone="rose">{props.lessons[0].subject}</Badge>
                <Badge tone="almond">{formatDate(props.lessons[0].lesson_date)}</Badge>
              </div>
              <p className="mt-2 font-semibold text-cocoa">{props.lessons[0].chapter ?? ""}</p>
              <p className="mt-1 text-sm text-cocoa-soft">{props.lessons[0].topics_taught ?? ""}</p>
            </article>
          ) : (
            <p className="surface-card px-4 py-5 text-sm text-cocoa-muted">{t("lessons.empty")}</p>
          )}
        </div>
      )}

      {/* Attendance */}
      {tab === "attendance" && (
        <div>
          <SectionHeader title={t("parent.attendance")} eyebrow={attPct !== null ? `${attPct}%` : undefined} />
          {att.length === 0 ? (
            <EmptyState title={t("att.empty")} body={t("att.emptyBody")} icon={<CalendarCheck size={32} />} />
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {att.map((a) => (
                <li key={a.date} className="surface-card flex items-center justify-between px-4 py-3">
                  <span className="text-sm font-medium text-cocoa">{formatDate(a.date)}</span>
                  <span className={cn("chip border", attTone[a.status], "text-cocoa")}>{t(`att.${a.status}`)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Lessons */}
      {tab === "lessons" && (
        <div>
          <SectionHeader title={t("parent.lessons")} />
          {props.lessons.length === 0 ? (
            <EmptyState title={t("lessons.empty")} body={t("lessons.emptyBody")} />
          ) : (
            <ol className="relative space-y-3 pl-5 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-0.5 before:rounded-full before:bg-white/70">
              {props.lessons.map((l) => (
                <li key={l.id} className="relative">
                  <span className="absolute -left-5 top-5 size-3.5 rounded-full border-2 border-blush bg-rose" aria-hidden />
                  <article className="surface-card p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="rose">{l.subject}</Badge>
                      {l.chapter && <Badge tone="almond">{l.chapter}</Badge>}
                      <time className="ml-auto text-[0.66rem] font-semibold text-cocoa-muted">{formatDate(l.lesson_date)}</time>
                    </div>
                    {l.topics_taught && <p className="mt-2 text-sm text-cocoa">{l.topics_taught}</p>}
                    {l.exercises_done && <p className="mt-1 text-xs text-cocoa-muted">✓ {l.exercises_done}</p>}
                    {l.topics_pending && <p className="mt-1 text-xs text-cocoa-muted">… {l.topics_pending}</p>}
                    {l.next_lesson && <p className="mt-2 rounded-2xl bg-white/60 px-3 py-2 text-xs text-cocoa-soft">Next: {l.next_lesson}</p>}
                  </article>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}

      {/* Homework */}
      {tab === "homework" && (
        <div>
          <SectionHeader title={t("parent.homework")} />
          {props.homework.length === 0 ? (
            <EmptyState title={t("hw.empty")} body={t("hw.emptyBody")} icon={<ClipboardList size={32} />} />
          ) : (
            <ul className="space-y-2.5">
              {props.homework.map((h) => (
                <li key={h.id} className="surface-card px-4 py-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-cocoa">{h.subject}{h.chapter ? ` · ${h.chapter}` : ""}</p>
                    <Badge tone={h.due_date < new Date().toISOString().slice(0, 10) ? "rose" : "blush"}>{formatDate(h.due_date)}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-cocoa-muted">{h.instructions}</p>
                </li>
              ))}
            </ul>
          )}
          <a href="/parent/homework" className="btn-primary mt-4 w-full">{t("hw.submitWork")}</a>
        </div>
      )}

      {/* Progress */}
      {tab === "progress" && (
        <div>
          <SectionHeader title={t("parent.progress")} />
          {props.progress.length === 0 ? (
            <EmptyState title={t("prog.empty")} body={t("prog.emptyBody")} />
          ) : (
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {props.progress.map((p) => (
                <li key={p.id} className="surface-card px-4 py-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-cocoa">{p.topic}</p>
                    <Badge tone={p.level === "mastered" || p.level === "completed" ? "success" : p.level === "needs_practice" ? "warning" : "muted"}>
                      {t(`prog.${p.level}`)}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-cocoa-muted">{p.subject} · {p.chapter}</p>
                  <div className="mt-2">
                    <ProgressBar value={levelValue(p.level) * 100} tone={p.level === "mastered" ? "rose" : "cocoa"} />
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 rounded-2xl bg-blush/50 px-4 py-3 text-xs text-cocoa">
            Progress levels: {t("prog.not_started")} → {t("prog.learning")} → {t("prog.needs_practice")} → {t("prog.completed")} → {t("prog.mastered")}
          </p>
        </div>
      )}

      {/* Tests */}
      {tab === "tests" && (
        <div>
          <SectionHeader title={t("parent.tests")} />
          {props.results.length === 0 ? (
            <EmptyState title={t("tests.empty")} body={t("tests.emptyBody")} />
          ) : (
            <ul className="space-y-2.5">
              {props.results.map(({ test, result }) => {
                const p = result.marks !== null ? Math.round((result.marks / test.max_marks) * 100) : null;
                return (
                  <li key={test.id} className="surface-card px-4 py-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-cocoa">{test.name}</p>
                        <p className="text-xs text-cocoa-muted">{test.subject} · {formatDate(test.test_date)}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-display text-2xl font-semibold text-cocoa">
                          {result.marks ?? "—"}<span className="text-sm text-cocoa-muted">/{test.max_marks}</span>
                        </p>
                        {p !== null && <p className="text-xs font-bold text-rose-deep">{p}%</p>}
                      </div>
                    </div>
                    {result.remarks && <p className="mt-2 text-xs italic text-cocoa-soft">“{result.remarks}”</p>}
                    <div className="mt-3"><ProgressBar value={p ?? 0} tone={p !== null && p >= 75 ? "rose" : "cocoa"} /></div>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-3 text-[0.7rem] text-cocoa-muted">{t("tests.rankingsOff")}</p>
        </div>
      )}

      {/* Fees */}
      {tab === "fees" && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="surface-card p-4 text-center">
              <p className="eyebrow">{t("common.total")}</p>
              <p className="font-display text-xl font-semibold text-cocoa">{inr(props.feeSummary.total)}</p>
            </div>
            <div className="surface-card p-4 text-center">
              <p className="eyebrow">{t("common.paid")}</p>
              <p className="font-display text-xl font-semibold text-cocoa">{inr(props.feeSummary.paid)}</p>
            </div>
            <div className="rounded-card border border-rose/40 bg-rose/15 p-4 text-center shadow-card">
              <p className="eyebrow">{t("common.balance")}</p>
              <p className="font-display text-xl font-semibold text-cocoa">{inr(props.feeSummary.balance)}</p>
            </div>
          </div>
          <ul className="space-y-2.5">
            {props.feeSummary.periods.map((fp) => (
              <li key={fp.id} className="surface-card flex items-center justify-between gap-3 px-4 py-3.5">
                <div>
                  <p className="text-sm font-semibold text-cocoa">{fp.label}</p>
                  <p className="text-xs text-cocoa-muted">{t("fees.dueDate")} {formatDate(fp.due_date)}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-cocoa">{inr(fp.amount - fp.discount)}</p>
                  <Badge tone={fp.status === "paid" ? "success" : fp.status === "overdue" ? "rose" : "warning"}>
                    {t(`fees.${fp.status}Status`)}
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
          <a href="/parent/fees" className="btn-primary w-full">{t("fees.reportPayment")}</a>
        </div>
      )}
    </div>
  );
}
