"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useT } from "@/components/providers/i18n-provider";
import { Avatar, Badge, EmptyState, ProgressBar, SectionHeader } from "@/components/ui/primitives";
import { Toast } from "@/components/ui/sheet";
import { markAttendanceAction } from "@/lib/actions/teacher";
import { cn, todayISO } from "@/lib/utils";
import type { AttendanceRecord, AttendanceStatus, ClassGroup, Student } from "@/lib/types";
import { CalendarCheck, CheckCheck, Save, Search } from "lucide-react";

const statuses: AttendanceStatus[] = ["present", "absent", "late", "leave"];
const statusStyles: Record<AttendanceStatus, string> = {
  present: "bg-[#D9EAD3] border-[#AFCB9F] text-cocoa",
  absent: "bg-rose/40 border-rose text-cocoa",
  late: "bg-[#FCE8CD] border-[#EFCB95] text-cocoa",
  leave: "bg-blush border-white text-cocoa",
};

export function AttendanceClient({
  classes,
  members,
  existing,
  date,
  classId,
  monthSummary,
}: {
  classes: ClassGroup[];
  members: Student[];
  existing: { session: { id: string } | null; records: AttendanceRecord[] };
  date: string;
  classId: string;
  monthSummary: { student_id: string; present: number; total: number; pct: number }[];
}) {
  const t = useT();
  const router = useRouter();
  const initial = useMemo(() => {
    const map = new Map<string, AttendanceStatus>();
    for (const r of existing.records) map.set(r.student_id, r.status);
    for (const m of members) if (!map.has(m.id)) map.set(m.id, "present");
    return map;
  }, [existing.records, members]);

  const [marks, setMarks] = useState<Map<string, AttendanceStatus>>(initial);
  useEffect(() => {
    setMarks(initial);
  }, [initial]);
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const visible = members.filter((m) => m.full_name.toLowerCase().includes(query.toLowerCase()));
  const counts = {
    present: [...marks.values()].filter((s) => s === "present").length,
    absent: [...marks.values()].filter((s) => s === "absent").length,
    late: [...marks.values()].filter((s) => s === "late").length,
    leave: [...marks.values()].filter((s) => s === "leave").length,
  };

  const go = (next: Record<string, string>) => {
    const p = new URLSearchParams();
    p.set("date", next.date ?? date);
    p.set("class_id", next.class_id ?? classId);
    router.push(`/teacher/attendance?${p.toString()}`);
  };

  const save = async () => {
    setSaving(true);
    try {
      const rows = members.map((m) => ({ student_id: m.id, status: marks.get(m.id) ?? "present" }));
      const fd = new FormData();
      fd.set("session_date", date);
      fd.set("class_id", classId);
      fd.set("rows", JSON.stringify(rows));
      const res = await markAttendanceAction(null, fd);
      if (res && "ok" in res && res.ok) {
        setToast("att.saved");
        router.refresh();
      } else {
        setToast(res && "error" in res && res.error ? res.error : "att.empty");
      }
    } catch {
      setToast("att.empty");
    } finally {
      setSaving(false);
    }
  };

  const bulkPresent = () => {
    const next = new Map(marks);
    for (const m of members) next.set(m.id, "present");
    setMarks(next);
  };

  if (!classes.length) {
    return <EmptyState title={t("groups.empty")} body={t("groups.emptyBody")} />;
  }

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title={t("att.mark")}
        eyebrow={date === todayISO() ? t("common.today") : date}
        action={
          <button className="btn-primary text-sm" onClick={save} disabled={saving || !members.length}>
            <Save size={16} /> {saving ? t("common.saving") : t("common.save")}
          </button>
        }
      />

      {/* Group + date selectors */}
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          {classes.map((c) => (
            <button
              key={c.id}
              onClick={() => go({ class_id: c.id })}
              className={cn(
                "shrink-0 rounded-pill px-4 py-2.5 text-xs font-bold transition-all",
                classId === c.id ? "bg-cocoa text-almond-light shadow-card" : "bg-white/65 text-cocoa hover:bg-white"
              )}
            >
              {c.name}
            </button>
          ))}
        </div>
        <input
          type="date"
          value={date}
          max={todayISO()}
          onChange={(e) => go({ date: e.target.value })}
          className="field sm:w-48"
          aria-label={t("common.date")}
        />
      </div>

      {!members.length ? (
        <EmptyState title={t("att.empty")} body={t("att.emptyBody")} />
      ) : (
        <>
          {/* Live counts */}
          <div className="grid grid-cols-4 gap-2.5">
            {statuses.map((s) => (
              <button
                key={s}
                onClick={() => s === "present" && bulkPresent()}
                className={cn("rounded-card border-2 px-2 py-3 text-center", statusStyles[s], s === "present" && "cursor-pointer")}
                aria-label={t(`att.${s}`)}
              >
                <p className="font-display text-2xl font-semibold leading-none">{counts[s]}</p>
                <p className="mt-1 text-[0.62rem] font-bold uppercase tracking-wider">{t(`att.${s}`)}</p>
              </button>
            ))}
          </div>

          {classes.find((c) => c.id === classId)?.schedule && (
            <p className="text-xs text-cocoa-muted">
              {t("groups.schedule")}: {classes.find((c) => c.id === classId)?.schedule}
            </p>
          )}

          {/* Search */}
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-cocoa-muted" />
            <input className="field pl-11" placeholder={`${t("common.search")}…`} value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>

          {/* Student rows — each with 4 status pills */}
          <ul className="space-y-3">
            {visible.map((m) => {
              const current = marks.get(m.id) ?? "present";
              return (
                <li key={m.id} className="surface-card p-3.5 sm:p-4">
                  <div className="flex items-center gap-3">
                    <Avatar name={m.full_name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-cocoa">{m.full_name}</p>
                      <p className="text-xs text-cocoa-muted">{m.standard ? `Std ${m.standard}` : ""}</p>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-4 gap-1.5" role="group" aria-label={m.full_name}>
                    {statuses.map((s) => (
                      <button
                        key={s}
                        onClick={() => {
                          const next = new Map(marks);
                          next.set(m.id, s);
                          setMarks(next);
                        }}
                        aria-pressed={current === s}
                        className={cn(
                          "rounded-pill border-2 px-1 py-2 text-[0.64rem] font-bold uppercase tracking-wider transition-all active:scale-95",
                          current === s ? statusStyles[s] : "border-white/70 bg-white/50 text-cocoa-muted hover:bg-white/80"
                        )}
                      >
                        {t(`att.${s}`)}
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>

          <button className="btn-primary w-full" onClick={save} disabled={saving}>
            {saving ? t("common.saving") : <><CheckCheck size={17} /> {t("common.save")} · {t("att.mark")}</>}
          </button>

          {/* Monthly summary */}
          {monthSummary.length > 0 && (
            <section>
              <SectionHeader title={t("att.monthly")} eyebrow={date.slice(0, 7)} />
              <ul className="space-y-2.5">
                {monthSummary
                  .sort((a, b) => a.pct - b.pct)
                  .map((row) => {
                    const stu = members.find((m) => m.id === row.student_id);
                    if (!stu) return null;
                    return (
                      <li key={row.student_id} className="surface-card px-4 py-3.5">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-cocoa">{stu.full_name}</span>
                          <Badge tone={row.pct < 75 ? "rose" : "success"}>
                            {row.present}/{row.total} · {row.pct}%
                          </Badge>
                        </div>
                        <ProgressBar value={row.pct} tone={row.pct < 75 ? "rose" : "blush"} />
                      </li>
                    );
                  })}
              </ul>
            </section>
          )}
        </>
      )}

      {toast && <Toast message={t(toast)} onDone={() => setToast(null)} />}
      <span className="sr-only"><CalendarCheck /></span>
    </div>
  );
}
