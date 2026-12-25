"use client";

import { useMemo, useState } from "react";
import { useT } from "@/components/providers/i18n-provider";
import { Badge, ProgressBar, SectionHeader, EmptyState } from "@/components/ui/primitives";
import { cn, formatDate, inr, todayISO } from "@/lib/utils";
import type { ClassGroup, FeePeriod, Payment, Student, Test } from "@/lib/types";
import { FileBarChart, Printer } from "lucide-react";

type ReportKind = "student" | "attendance" | "fees" | "outstanding" | "tests";

export function ReportsClient({
  students,
  classes,
  tests,
  feePeriods,
  payments,
  attendanceByStudent,
}: {
  students: Student[];
  classes: ClassGroup[];
  tests: Test[];
  feePeriods: FeePeriod[];
  payments: Payment[];
  attendanceByStudent: [string, { date: string; status: string }[]][];
}) {
  const t = useT();
  const [kind, setKind] = useState<ReportKind>("attendance");
  const [studentId, setStudentId] = useState("all");
  const [from, setFrom] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().slice(0, 10);
  });
  const [to, setTo] = useState(todayISO());

  const attMap = new Map(attendanceByStudent);

  const rows = useMemo(() => {
    if (kind === "attendance") {
      const list: { name: string; detail: string; pct: number | null }[] = [];
      for (const s of students) {
        if (studentId !== "all" && s.id !== studentId) continue;
        const recs = (attMap.get(s.id) ?? []).filter((r) => r.date >= from && r.date <= to);
        if (!recs.length && studentId === "all") continue;
        const present = recs.filter((r) => r.status === "present" || r.status === "late").length;
        list.push({
          name: s.full_name,
          detail: `${present}/${recs.length} · ${recs.filter((r) => r.status === "absent").length} absent`,
          pct: recs.length ? Math.round((present / recs.length) * 100) : null,
        });
      }
      return list.sort((a, b) => (a.pct ?? 0) - (b.pct ?? 0));
    }
    if (kind === "fees" || kind === "outstanding") {
      return students
        .filter((s) => studentId === "all" || s.id === studentId)
        .map((s) => {
          const fps = feePeriods.filter((f) => f.student_id === s.id && f.period_start >= from && f.period_start <= to);
          const paid = payments.filter((p) => p.student_id === s.id && p.paid_on >= from && p.paid_on <= to).reduce((a, p) => a + p.amount, 0);
          const due = fps.reduce((a, f) => a + f.amount - f.discount, 0);
          const balance = Math.max(0, due - paid);
          return { name: s.full_name, detail: `Paid ${inr(paid)} · Due ${inr(balance)}`, pct: due ? Math.min(100, Math.round((paid / due) * 100)) : 100, balance };
        })
        .filter((r) => kind === "fees" || r.balance > 0)
        .sort((a, b) => (a.pct ?? 0) - (b.pct ?? 0));
    }
    if (kind === "tests") {
      return tests
        .filter((x) => x.test_date >= from && x.test_date <= to)
        .map((x) => ({ name: x.name, detail: `${x.subject} · ${formatDate(x.test_date)} · max ${x.max_marks}`, pct: null }));
    }
    // student report
    const s = students.find((x) => x.id === studentId);
    if (!s) return [];
    const recs = attMap.get(s.id) ?? [];
    const present = recs.filter((r) => r.status === "present" || r.status === "late").length;
    const fps = feePeriods.filter((f) => f.student_id === s.id);
    const paid = payments.filter((p) => p.student_id === s.id).reduce((a, p) => a + p.amount, 0);
    return [
      { name: t("parent.attendance"), detail: `${present}/${recs.length} sessions`, pct: recs.length ? Math.round((present / recs.length) * 100) : null },
      { name: t("fees.title"), detail: `${inr(paid)} paid · ${inr(Math.max(0, fps.reduce((a, f) => a + f.amount - f.discount, 0) - paid))} balance`, pct: null },
      { name: t("nav.groups"), detail: `${classes.length} groups · ${tests.length} tests on record`, pct: null },
    ];
  }, [kind, studentId, from, to, students, feePeriods, payments, tests, attMap, classes.length, t]);

  const kinds: { id: ReportKind; labelKey: string }[] = [
    { id: "attendance", labelKey: "rep.attendance" },
    { id: "fees", labelKey: "rep.fees" },
    { id: "outstanding", labelKey: "rep.outstanding" },
    { id: "tests", labelKey: "rep.tests" },
    { id: "student", labelKey: "rep.student" },
  ];

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title={t("rep.title")}
        eyebrow="Generated from live records"
        action={
          <button className="btn-ghost text-sm no-print" onClick={() => window.print()}>
            <Printer size={15} /> {t("common.print")}
          </button>
        }
      />

      {/* Controls */}
      <div className="surface-card space-y-4 p-4 no-print">
        <div className="flex flex-wrap gap-2">
          {kinds.map((k) => (
            <button
              key={k.id}
              onClick={() => setKind(k.id)}
              className={cn(
                "rounded-pill px-4 py-2 text-xs font-bold uppercase tracking-wider",
                kind === k.id ? "bg-cocoa text-almond-light" : "bg-white/65 text-cocoa"
              )}
            >
              {t(k.labelKey)}
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="field-label" htmlFor="rep-from">{t("common.from")}</label>
            <input id="rep-from" type="date" className="field" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="rep-to">{t("common.to")}</label>
            <input id="rep-to" type="date" className="field" value={to} max={todayISO()} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="rep-student">{t("leave.student")}</label>
            <select id="rep-student" className="field" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
              <option value="all">{t("common.all")}</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.full_name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Report sheet */}
      <section className="surface-card overflow-hidden p-0">
        <header className="border-b border-white/60 bg-blush/40 px-5 py-4">
          <p className="font-script text-2xl text-cocoa">The Girls</p>
          <h2 className="font-display text-lg font-semibold text-cocoa">{t(kinds.find((k) => k.id === kind)!.labelKey)}</h2>
          <p className="text-xs text-cocoa-muted">
            {formatDate(from)} → {formatDate(to)} · generated {formatDate(todayISO())}
          </p>
        </header>

        {rows.length === 0 ? (
          <div className="p-5">
            <EmptyState title={t("common.noResults")} body="Adjust the date range or filters." icon={<FileBarChart size={30} />} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t("common.name")}</th>
                  <th>{t("common.status")}</th>
                  <th className="w-40">{t("att.percentage")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.name}>
                    <td className="font-medium text-cocoa">{r.name}</td>
                    <td className="text-cocoa-soft">{r.detail}</td>
                    <td>
                      {r.pct !== null ? (
                        <div className="flex items-center gap-2">
                          <ProgressBar value={r.pct} tone={r.pct >= 75 ? "rose" : "cocoa"} />
                          <span className="w-10 shrink-0 text-xs font-bold text-cocoa">{r.pct}%</span>
                        </div>
                      ) : (
                        <Badge tone="muted">—</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <footer className="border-t border-white/60 px-5 py-3 text-[0.65rem] text-cocoa-muted">
          The Girls · tuition management · authorised use only
        </footer>
      </section>
    </div>
  );
}
