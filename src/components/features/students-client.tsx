"use client";

import { useFormAction } from "@/lib/hooks/use-form-action";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useT } from "@/components/providers/i18n-provider";
import { Avatar, Badge, EmptyState, SectionHeader } from "@/components/ui/primitives";
import { Sheet, Toast } from "@/components/ui/sheet";
import { createStudentAction, setStudentStatusAction } from "@/lib/actions/teacher";
import { cn, formatDate, inr, todayISO } from "@/lib/utils";
import type { ClassGroup, Student } from "@/lib/types";
import { Archive, ArchiveRestore, Plus, Search, Users } from "lucide-react";
import { useState, useTransition } from "react";

export function StudentsClient({
  students,
  classes,
  initialQuery,
  initialStatus,
}: {
  students: Student[];
  classes: ClassGroup[];
  initialQuery: string;
  initialStatus: string;
}) {
  const t = useT();
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(initialQuery);
  const [addOpen, setAddOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const { submit, error, pending } = useFormAction(createStudentAction);
  const [isPending, startTransition] = useTransition();

  const filter = (next: Record<string, string>) => {
    const p = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    router.push(`/teacher/students?${p.toString()}`);
  };

  const toggleStatus = (s: Student) => {
    startTransition(async () => {
      await setStudentStatusAction(s.id, s.status === "active" ? "archived" : "active");
      setToast(s.status === "active" ? "students.archived" : "students.unarchive");
      router.refresh();
    });
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title={t("students.title")}
        eyebrow={`${students.length} shown`}
        action={
          <button className="btn-primary text-sm" onClick={() => setAddOpen(true)}>
            <Plus size={17} /> {t("students.add")}
          </button>
        }
      />

      {/* Search + filters — pill language */}
      <div className="space-y-3">
        <div className="relative">
          <Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-cocoa-muted" />
          <input
            className="field pl-11"
            placeholder={`${t("common.search")}…`}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && filter({ q })}
            aria-label={t("common.search")}
          />
        </div>
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          <button
            className={cn("chip border", initialStatus === "active" ? "bg-cocoa text-almond-light border-cocoa" : "bg-white/60 text-cocoa border-white")}
            onClick={() => filter({ status: "active" })}
          >
            {t("students.active")}
          </button>
          <button
            className={cn("chip border", initialStatus === "archived" ? "bg-cocoa text-almond-light border-cocoa" : "bg-white/60 text-cocoa border-white")}
            onClick={() => filter({ status: "archived" })}
          >
            {t("students.archived")}
          </button>
          <button
            className={cn("chip border", initialStatus === "all" ? "bg-cocoa text-almond-light border-cocoa" : "bg-white/60 text-cocoa border-white")}
            onClick={() => filter({ status: "all" })}
          >
            {t("common.all")}
          </button>
          <span className="mx-1 w-px shrink-0 bg-white/70" aria-hidden />
          <button
            className={cn("chip border", !params.get("class_id") ? "bg-rose text-cocoa border-rose" : "bg-white/60 text-cocoa border-white")}
            onClick={() => filter({ class_id: "" })}
          >
            {t("common.all")} · {t("nav.groups")}
          </button>
          {classes.map((c) => (
            <button
              key={c.id}
              className={cn("chip border", params.get("class_id") === c.id ? "bg-rose text-cocoa border-rose" : "bg-white/60 text-cocoa border-white")}
              onClick={() => filter({ class_id: c.id })}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {/* Student list — card rows (tables become cards on mobile) */}
      {students.length === 0 ? (
        <EmptyState
          title={t("students.empty")}
          body={t("students.emptyBody")}
          icon={<Users size={34} />}
          action={
            <button className="btn-primary" onClick={() => setAddOpen(true)}>
              <Plus size={17} /> {t("students.add")}
            </button>
          }
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {students.map((s) => (
            <li key={s.id}>
              <Link
                href={`/teacher/students/${s.id}`}
                className="surface-card group flex items-center gap-4 p-4 transition-all hover:-translate-y-0.5 hover:shadow-lift"
              >
                <Avatar name={s.full_name} size="lg" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-semibold text-cocoa">{s.full_name}</p>
                    {s.status === "archived" && <Badge tone="muted">{t("students.archived")}</Badge>}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-cocoa-muted">
                    {s.standard ? `Std ${s.standard}` : "—"}{s.school ? ` · ${s.school}` : ""}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <Badge tone="rose">{inr(s.monthly_fee)}/mo</Badge>
                    <Badge tone="almond">{formatDate(s.admission_date)}</Badge>
                  </div>
                </div>
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    toggleStatus(s);
                  }}
                  className="btn-icon size-9 bg-white/70 text-cocoa-soft hover:bg-white"
                  aria-label={s.status === "active" ? t("students.archive") : t("students.unarchive")}
                  disabled={isPending}
                >
                  {s.status === "active" ? <Archive size={15} /> : <ArchiveRestore size={15} />}
                </button>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {/* Add student sheet */}
      <Sheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={t("students.add")}
        footer={
          <>
            <button className="btn-ghost flex-1" onClick={() => setAddOpen(false)}>
              {t("common.cancel")}
            </button>
            <button type="submit" form="add-student-form" className="btn-primary flex-1" disabled={pending}>
              {pending ? t("common.saving") : t("common.save")}
            </button>
          </>
        }
      >
        <form
            id="add-student-form"
            action={async (fd) => {
              const res = await submit(fd);
              if (res.ok) {
                setAddOpen(false);
                setToast("students.add");
                router.refresh();
              }
            }}
            className="space-y-4"
          >
          {error && (
            <p className="rounded-pill bg-rose/25 px-4 py-2.5 text-sm font-medium text-cocoa" role="alert">
              {t(error)}
            </p>
          )}
          <div>
            <label className="field-label" htmlFor="st-name">{t("common.name")} *</label>
            <input id="st-name" name="full_name" required minLength={2} className="field" placeholder="Aarathi Ramesh" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label" htmlFor="st-std">{t("students.standard")}</label>
              <input id="st-std" name="standard" className="field" placeholder="10" />
            </div>
            <div>
              <label className="field-label" htmlFor="st-fee">{t("students.fee")} (₹)</label>
              <input id="st-fee" name="monthly_fee" type="number" min={0} step={100} className="field" placeholder="2500" />
            </div>
          </div>
          <div>
            <label className="field-label" htmlFor="st-school">{t("students.school")}</label>
            <input id="st-school" name="school" className="field" placeholder="St. Mary's Matriculation" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label" htmlFor="st-dob">{t("students.dob")}</label>
              <input id="st-dob" name="date_of_birth" type="date" max={todayISO()} className="field" />
            </div>
            <div>
              <label className="field-label" htmlFor="st-adm">{t("students.admission")}</label>
              <input id="st-adm" name="admission_date" type="date" defaultValue={todayISO()} className="field" />
            </div>
          </div>
          <div>
            <label className="field-label" htmlFor="st-notes">{t("common.notes")} <span className="normal-case tracking-normal">({t("common.optional")})</span></label>
            <textarea id="st-notes" name="notes" rows={2} className="field rounded-3xl" placeholder="Anything the teacher should remember…" />
          </div>
        </form>
      </Sheet>

      {toast && <Toast message={t(toast)} onDone={() => setToast(null)} />}
    </div>
  );
}
