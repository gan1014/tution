"use client";

import { useFormAction } from "@/lib/hooks/use-form-action";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/providers/i18n-provider";
import { Avatar, Badge, ProgressBar, SectionHeader, EmptyState } from "@/components/ui/primitives";
import { Sheet, Toast } from "@/components/ui/sheet";
import { linkParentAction, updateStudentAction } from "@/lib/actions/teacher";
import { cn, formatDate, inr, levelValue } from "@/lib/utils";
import type {
  AttendanceRecord,
  FeePeriod,
  Homework,
  Lesson,
  ParentProfile,
  Payment,
  ProgressEntry,
  Student,
  Test,
  TestResult,
} from "@/lib/types";
import { ArrowLeft, Pencil } from "lucide-react";

type Tab = "overview" | "attendance" | "homework" | "tests" | "fees" | "progress";

const attTone: Record<string, string> = {
  present: "bg-[#D9EAD3] text-cocoa border-[#B7D4AE]",
  late: "bg-[#FCE8CD] text-cocoa border-[#F3D3A3]",
  absent: "bg-rose/30 text-cocoa border-rose/50",
  leave: "bg-blush text-cocoa border-white/60",
};

export function StudentDetailClient(props: {
  student: Student;
  attendance: { date: string; status: AttendanceRecord["status"] }[];
  homework: Homework[];
  results: { test: Test; result: TestResult }[];
  feeSummary: { periods: FeePeriod[]; payments: Payment[]; total: number; paid: number; balance: number };
  progress: ProgressEntry[];
  lessons: Lesson[];
  linkedParents: ParentProfile[];
  allParents: ParentProfile[];
}) {
  const t = useT();
  const router = useRouter();
  const { student } = props;
  const [tab, setTab] = useState<Tab>("overview");
  const [editOpen, setEditOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const { submit, error, pending: editPending } = useFormAction(updateStudentAction.bind(null, student.id));
  const [linkPending, setLinkPending] = useState(false);

  const tabs: { id: Tab; labelKey: string }[] = [
    { id: "overview", labelKey: "students.tabOverview" },
    { id: "attendance", labelKey: "students.tabAttendance" },
    { id: "homework", labelKey: "students.tabHomework" },
    { id: "tests", labelKey: "students.tabTests" },
    { id: "fees", labelKey: "students.tabFees" },
    { id: "progress", labelKey: "students.tabProgress" },
  ];

  const attPct = props.attendance.length
    ? Math.round((props.attendance.filter((a) => a.status === "present" || a.status === "late").length / props.attendance.length) * 100)
    : null;

  const bySubject = new Map<string, { done: number; total: number }>();
  for (const p of props.progress) {
    const cur = bySubject.get(p.subject) ?? { done: 0, total: 0 };
    cur.total++;
    if (p.level === "completed" || p.level === "mastered") cur.done++;
    bySubject.set(p.subject, cur);
  }

  return (
    <div className="space-y-5 animate-fade-in">
      <button onClick={() => router.back()} className="inline-flex items-center gap-1.5 text-sm font-semibold text-cocoa-soft hover:text-cocoa">
        <ArrowLeft size={16} /> {t("students.title")}
      </button>

      {/* Profile hero */}
      <section className="surface-card relative overflow-hidden p-5 sm:p-6">
        <div className="quarter-circle -right-12 -top-12 size-40 bg-blush/70" aria-hidden />
        <div className="relative flex flex-wrap items-center gap-4">
          <Avatar name={student.full_name} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-cocoa">{student.full_name}</h1>
              <Badge tone={student.status === "active" ? "rose" : "muted"}>
                {student.status === "active" ? t("students.active") : t("students.archived")}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-cocoa-muted">
              {student.standard ? `Std ${student.standard}` : ""}
              {student.school ? ` · ${student.school}` : ""}
              {student.date_of_birth ? ` · DOB ${formatDate(student.date_of_birth)}` : ""}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <Badge tone="cocoa">{inr(student.monthly_fee)}/mo</Badge>
              <Badge tone="almond">Since {formatDate(student.admission_date)}</Badge>
              {attPct !== null && <Badge tone="blush">{attPct}% {t("att.percentage")}</Badge>}
            </div>
          </div>
          <button className="btn-ghost" onClick={() => setEditOpen(true)}>
            <Pencil size={15} /> {t("common.edit")}
          </button>
        </div>
        {student.notes && (
          <p className="relative mt-4 rounded-2xl bg-white/60 px-4 py-3 text-sm italic text-cocoa-soft">“{student.notes}”</p>
        )}
      </section>

      {/* Tabs — pill segmented control */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="tablist">
        {tabs.map((tb) => (
          <button
            key={tb.id}
            role="tab"
            aria-selected={tab === tb.id}
            onClick={() => setTab(tb.id)}
            className={cn(
              "shrink-0 rounded-pill px-4 py-2 text-xs font-bold uppercase tracking-wider transition-all",
              tab === tb.id ? "bg-cocoa text-almond-light shadow-card" : "bg-white/60 text-cocoa-soft hover:bg-white/85"
            )}
          >
            {t(tb.labelKey)}
          </button>
        ))}
      </div>

      {/* ---- Overview ---- */}
      {tab === "overview" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <SectionHeader title={t("students.tabOverview")} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="surface-card p-4">
              <p className="eyebrow">{t("parent.attendance")}</p>
              <p className="mt-1 font-display text-3xl font-semibold text-cocoa">{attPct ?? "—"}%</p>
              <p className="text-xs text-cocoa-muted">{props.attendance.length} sessions recorded</p>
            </div>
            <div className="surface-card p-4">
              <p className="eyebrow">{t("fees.balance")}</p>
              <p className="mt-1 font-display text-3xl font-semibold text-cocoa">{inr(props.feeSummary.balance)}</p>
              <p className="text-xs text-cocoa-muted">{inr(props.feeSummary.paid)} {t("common.paid").toLowerCase()}</p>
            </div>
          </div>

          <div className="lg:col-span-2">
            <SectionHeader
              title={t("students.parent")}
              action={
                <button className="text-xs font-bold uppercase tracking-widest text-cocoa-soft hover:text-cocoa" onClick={() => setLinkOpen(true)}>
                  + {t("students.linkParent")}
                </button>
              }
            />
            {props.linkedParents.length === 0 ? (
              <p className="surface-card px-4 py-5 text-sm text-cocoa-muted">{t("students.noParent")}</p>
            ) : (
              <ul className="space-y-2.5">
                {props.linkedParents.map((p) => (
                  <li key={p.id} className="surface-card flex items-center gap-3 px-4 py-3.5">
                    <Avatar name={p.full_name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-cocoa">{p.full_name}</p>
                      <p className="truncate text-xs text-cocoa-muted">{p.phone ?? p.email ?? ""}</p>
                    </div>
                    <Badge tone="rose">{p.children.length} {t("parents.children").toLowerCase()}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="lg:col-span-2">
            <SectionHeader title={t("parent.lessons")} />
            {props.lessons.length === 0 ? (
              <p className="surface-card px-4 py-5 text-sm text-cocoa-muted">{t("lessons.empty")}</p>
            ) : (
              <ul className="space-y-2.5">
                {props.lessons.slice(0, 4).map((l) => (
                  <li key={l.id} className="surface-card px-4 py-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-cocoa">{l.subject}{l.chapter ? ` · ${l.chapter}` : ""}</p>
                      <Badge tone="almond">{formatDate(l.lesson_date)}</Badge>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-cocoa-muted">{l.topics_taught ?? l.remarks ?? ""}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* ---- Attendance ---- */}
      {tab === "attendance" && (
        <div>
          <SectionHeader title={t("students.tabAttendance")} eyebrow={attPct !== null ? `${attPct}% ${t("att.percentage")}` : undefined} />
          {props.attendance.length === 0 ? (
            <EmptyState title={t("att.empty")} body={t("att.emptyBody")} />
          ) : (
            <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {props.attendance.map((a) => (
                <li key={a.date} className="surface-card flex items-center justify-between px-4 py-3">
                  <span className="text-sm font-medium text-cocoa">{formatDate(a.date)}</span>
                  <span className={cn("chip border", attTone[a.status])}>{t(`att.${a.status}`)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* ---- Homework ---- */}
      {tab === "homework" && (
        <div>
          <SectionHeader title={t("students.tabHomework")} />
          {props.homework.length === 0 ? (
            <EmptyState title={t("hw.empty")} body={t("hw.emptyBody")} />
          ) : (
            <ul className="space-y-2.5">
              {props.homework.map((h) => (
                <li key={h.id} className="surface-card px-4 py-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-cocoa">{h.subject}{h.chapter ? ` · ${h.chapter}` : ""}</p>
                    <Badge tone={h.due_date < new Date().toISOString().slice(0, 10) ? "cocoa" : "rose"}>
                      {t("hw.due")} {formatDate(h.due_date)}
                    </Badge>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-cocoa-muted">{h.instructions}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* ---- Tests ---- */}
      {tab === "tests" && (
        <div>
          <SectionHeader title={t("students.tabTests")} />
          {props.results.length === 0 ? (
            <EmptyState title={t("tests.empty")} body={t("tests.emptyBody")} />
          ) : (
            <ul className="space-y-2.5">
              {props.results.map(({ test, result }) => {
                const p = result.marks !== null ? Math.round((result.marks / test.max_marks) * 100) : null;
                return (
                  <li key={test.id} className="surface-card px-4 py-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-cocoa">{test.name}</p>
                        <p className="text-xs text-cocoa-muted">{test.subject} · {formatDate(test.test_date)}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-display text-2xl font-semibold text-cocoa">
                          {result.marks ?? "—"}<span className="text-sm text-cocoa-muted">/{test.max_marks}</span>
                        </p>
                        {p !== null && <p className="text-xs font-semibold text-rose-deep">{p}%</p>}
                      </div>
                    </div>
                    {result.remarks && <p className="mt-2 rounded-2xl bg-white/60 px-3 py-2 text-xs italic text-cocoa-soft">{result.remarks}</p>}
                    <div className="mt-3">
                      <ProgressBar value={p ?? 0} tone={p !== null && p >= 75 ? "rose" : "cocoa"} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-3 text-[0.7rem] text-cocoa-muted">{t("tests.rankingsOff")}</p>
        </div>
      )}

      {/* ---- Fees ---- */}
      {tab === "fees" && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="surface-card p-4 text-center">
              <p className="eyebrow">{t("common.total")}</p>
              <p className="mt-1 font-display text-xl font-semibold text-cocoa">{inr(props.feeSummary.total)}</p>
            </div>
            <div className="surface-card p-4 text-center">
              <p className="eyebrow">{t("common.paid")}</p>
              <p className="mt-1 font-display text-xl font-semibold text-cocoa">{inr(props.feeSummary.paid)}</p>
            </div>
            <div className="surface-card p-4 text-center bg-rose/20 border border-rose/40">
              <p className="eyebrow">{t("common.balance")}</p>
              <p className="mt-1 font-display text-xl font-semibold text-cocoa">{inr(props.feeSummary.balance)}</p>
            </div>
          </div>
          <SectionHeader title={t("fees.history")} />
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
            {props.feeSummary.periods.length === 0 && (
              <li className="surface-card px-4 py-5 text-sm text-cocoa-muted">{t("fees.empty")}</li>
            )}
          </ul>
        </div>
      )}

      {/* ---- Progress ---- */}
      {tab === "progress" && (
        <div className="space-y-4">
          <SectionHeader title={t("students.tabProgress")} />
          {props.progress.length === 0 ? (
            <EmptyState title={t("prog.empty")} body={t("prog.emptyBody")} />
          ) : (
            <>
              {[...bySubject.entries()].map(([subject, v]) => (
                <div key={subject} className="surface-card p-4">
                  <ProgressBar value={(v.done / v.total) * 100} label={subject} />
                </div>
              ))}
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
                      <ProgressBar value={levelValue(p.level) * 100} tone="cocoa" />
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      {/* Edit sheet */}
      <Sheet
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={t("students.edit")}
        footer={
          <>
            <button className="btn-ghost flex-1" onClick={() => setEditOpen(false)}>{t("common.cancel")}</button>
            <button type="submit" form="edit-student" className="btn-primary flex-1" disabled={editPending}>
              {editPending ? t("common.saving") : t("common.save")}
            </button>
          </>
        }
      >
        <form
          id="edit-student"
          action={async (fd) => {
            const res = await submit(fd);
            if (res.ok) {
              setEditOpen(false);
              setToast("common.save");
              router.refresh();
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="field-label" htmlFor="e-name">{t("common.name")} *</label>
            <input id="e-name" name="full_name" required defaultValue={student.full_name} className="field" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label" htmlFor="e-std">{t("students.standard")}</label>
              <input id="e-std" name="standard" defaultValue={student.standard ?? ""} className="field" />
            </div>
            <div>
              <label className="field-label" htmlFor="e-fee">{t("students.fee")} (₹)</label>
              <input id="e-fee" name="monthly_fee" type="number" min={0} defaultValue={student.monthly_fee} className="field" />
            </div>
          </div>
          <div>
            <label className="field-label" htmlFor="e-school">{t("students.school")}</label>
            <input id="e-school" name="school" defaultValue={student.school ?? ""} className="field" />
          </div>
          <div>
            <label className="field-label" htmlFor="e-dob">{t("students.dob")}</label>
            <input id="e-dob" name="date_of_birth" type="date" defaultValue={student.date_of_birth ?? ""} className="field" />
          </div>
          <div>
            <label className="field-label" htmlFor="e-notes">{t("common.notes")}</label>
            <textarea id="e-notes" name="notes" rows={3} defaultValue={student.notes ?? ""} className="field rounded-3xl" />
          </div>
        </form>
      </Sheet>

      {/* Link parent sheet */}
      <Sheet
        open={linkOpen}
        onClose={() => setLinkOpen(false)}
        title={t("students.linkParent")}
        footer={
          <>
            <button className="btn-ghost flex-1" onClick={() => setLinkOpen(false)}>{t("common.cancel")}</button>
            <button type="submit" form="link-parent" className="btn-primary flex-1" disabled={linkPending}>
              {t("common.confirm")}
            </button>
          </>
        }
      >
        <form
          id="link-parent"
          action={async (fd) => {
            const parentId = String(fd.get("parent_id") ?? "");
            if (!parentId) return;
            setLinkPending(true);
            try {
              const res = await linkParentAction(student.id, parentId);
              if (res.ok) {
                setLinkOpen(false);
                setToast("common.save");
                router.refresh();
              }
            } finally {
              setLinkPending(false);
            }
          }}
          className="space-y-3"
        >
          <div>
            <label className="field-label" htmlFor="lp-parent">{t("parents.title")}</label>
            <select id="lp-parent" name="parent_id" required className="field">
              <option value="">—</option>
              {props.allParents.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name} ({p.children.length} {t("parents.children").toLowerCase()})
                </option>
              ))}
            </select>
          </div>
          <p className="text-xs text-cocoa-muted">{t("parents.emptyBody")}</p>
        </form>
      </Sheet>

      {toast && <Toast message={t(toast)} onDone={() => setToast(null)} />}
    </div>
  );
}
