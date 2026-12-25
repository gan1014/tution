"use client";

import { useFormAction } from "@/lib/hooks/use-form-action";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useT } from "@/components/providers/i18n-provider";
import { Avatar, Badge, EmptyState, ProgressBar, SectionHeader } from "@/components/ui/primitives";
import { Sheet, Toast } from "@/components/ui/sheet";
import { upsertProgressAction } from "@/lib/actions/teacher";
import { cn, levelValue, LEVEL_ORDER } from "@/lib/utils";
import type { ProgressEntry, ProgressLevel, Student } from "@/lib/types";
import { Check, Plus, Target } from "lucide-react";

const levelTone: Record<ProgressLevel, string> = {
  not_started: "muted",
  learning: "blush",
  needs_practice: "warning",
  completed: "success",
  mastered: "rose",
} as Record<ProgressLevel, string>;

export function ProgressClient({ progress, students }: { progress: ProgressEntry[]; students: Student[] }) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [studentFilter, setStudentFilter] = useState<string>("all");
  const [toast, setToast] = useState<string | null>(null);
  const { submit, error, pending } = useFormAction(upsertProgressAction);

  const filtered = useMemo(
    () => (studentFilter === "all" ? progress : progress.filter((p) => p.student_id === studentFilter)),
    [progress, studentFilter]
  );

  // Group by subject for the summary header
  const bySubject = new Map<string, { done: number; total: number }>();
  for (const p of filtered) {
    const cur = bySubject.get(p.subject) ?? { done: 0, total: 0 };
    cur.total++;
    if (p.level === "completed" || p.level === "mastered") cur.done++;
    bySubject.set(p.subject, cur);
  }

  const byStudent = new Map<string, ProgressEntry[]>();
  for (const p of filtered) {
    const arr = byStudent.get(p.student_id) ?? [];
    arr.push(p);
    byStudent.set(p.student_id, arr);
  }

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title={t("prog.title")}
        eyebrow={`${filtered.length} topic entries`}
        action={
          <button className="btn-primary text-sm" onClick={() => setOpen(true)}>
            <Plus size={17} /> {t("prog.update")}
          </button>
        }
      />

      {/* Subject rollup */}
      {bySubject.size > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[...bySubject.entries()].map(([subject, v]) => (
            <div key={subject} className="surface-card p-4">
              <ProgressBar value={(v.done / v.total) * 100} label={subject} />
              <p className="mt-1.5 text-xs text-cocoa-muted">{v.done}/{v.total} {t("prog.completed").toLowerCase()}</p>
            </div>
          ))}
        </div>
      )}

      {/* Student filter pills */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        <button
          onClick={() => setStudentFilter("all")}
          className={cn("shrink-0 rounded-pill px-4 py-2 text-xs font-bold", studentFilter === "all" ? "bg-cocoa text-almond-light" : "bg-white/65 text-cocoa")}
        >
          {t("common.all")}
        </button>
        {students.map((s) => (
          <button
            key={s.id}
            onClick={() => setStudentFilter(s.id)}
            className={cn("shrink-0 rounded-pill px-4 py-2 text-xs font-bold", studentFilter === s.id ? "bg-cocoa text-almond-light" : "bg-white/65 text-cocoa")}
          >
            {s.full_name.split(" ")[0]}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState title={t("prog.empty")} body={t("prog.emptyBody")} icon={<Target size={34} />} action={<button className="btn-primary" onClick={() => setOpen(true)}><Plus size={17} /> {t("prog.update")}</button>} />
      ) : (
        <div className="space-y-4">
          {[...byStudent.entries()].map(([sid, entries]) => {
            const stu = students.find((s) => s.id === sid);
            if (!stu) return null;
            return (
              <section key={sid} className="surface-card p-4 sm:p-5">
                <div className="mb-3 flex items-center gap-3">
                  <Avatar name={stu.full_name} size="sm" />
                  <div>
                    <p className="text-sm font-semibold text-cocoa">{stu.full_name}</p>
                    <p className="text-xs text-cocoa-muted">{stu.standard ? `Std ${stu.standard}` : ""}</p>
                  </div>
                </div>
                <ul className="grid gap-2.5 sm:grid-cols-2">
                  {entries.map((p) => (
                    <li key={p.id} className="rounded-2xl bg-white/60 px-3.5 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-cocoa">{p.topic}</p>
                        <Badge tone={levelTone[p.level] as "rose"}>{t(`prog.${p.level}`)}</Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-cocoa-muted">{p.subject} · {p.chapter}</p>
                      <div className="mt-2">
                        <ProgressBar value={levelValue(p.level) * 100} tone={p.level === "mastered" || p.level === "completed" ? "rose" : "cocoa"} />
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={t("prog.update")}
        footer={
          <>
            <button className="btn-ghost flex-1" onClick={() => setOpen(false)}>{t("common.cancel")}</button>
            <button type="submit" form="prog-form" className="btn-primary flex-1" disabled={pending}>
              {pending ? t("common.saving") : t("common.save")}
            </button>
          </>
        }
      >
        <form
          id="prog-form"
          action={async (fd) => {
            const res = await submit(fd);
            if (res.ok) {
              setOpen(false);
              setToast("prog.update");
              router.refresh();
            }
          }}
          className="space-y-4"
        >
          {error && <p className="rounded-pill bg-rose/25 px-4 py-2.5 text-sm font-medium text-cocoa">{t(error)}</p>}
          <div>
            <label className="field-label" htmlFor="p-student">{t("leave.student")} *</label>
            <select id="p-student" name="student_id" required className="field">
              <option value="">—</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.full_name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label" htmlFor="p-subject">{t("common.subject")} *</label>
              <input id="p-subject" name="subject" required className="field" placeholder="Mathematics" />
            </div>
            <div>
              <label className="field-label" htmlFor="p-chapter">{t("prog.chapter")} *</label>
              <input id="p-chapter" name="chapter" required className="field" placeholder="Trigonometry" />
            </div>
          </div>
          <div>
            <label className="field-label" htmlFor="p-topic">{t("prog.topic")} *</label>
            <input id="p-topic" name="topic" required className="field" placeholder="Heights and distances" />
          </div>
          <div>
            <label className="field-label">{t("common.status")} *</label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {LEVEL_ORDER.map((lvl) => (
                <label key={lvl} className="cursor-pointer">
                  <input type="radio" name="level" value={lvl} defaultChecked={lvl === "learning"} className="peer sr-only" />
                  <span className="flex items-center justify-center gap-1 rounded-pill border-2 border-white/70 bg-white/50 px-3 py-2.5 text-center text-[0.68rem] font-bold peer-checked:border-cocoa peer-checked:bg-cocoa peer-checked:text-almond-light">
                    {lvl === "mastered" && <Check size={12} />}
                    {t(`prog.${lvl}`)}
                  </span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="field-label" htmlFor="p-notes">{t("common.notes")}</label>
            <input id="p-notes" name="notes" className="field" />
          </div>
        </form>
      </Sheet>

      {toast && <Toast message={t(toast)} onDone={() => setToast(null)} />}
    </div>
  );
}
