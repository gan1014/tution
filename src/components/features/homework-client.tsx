"use client";

import { useFormAction } from "@/lib/hooks/use-form-action";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/providers/i18n-provider";
import { Badge, EmptyState, SectionHeader } from "@/components/ui/primitives";
import { Sheet, Toast } from "@/components/ui/sheet";
import { createHomeworkAction } from "@/lib/actions/teacher";
import { cn, todayISO } from "@/lib/utils";
import type { ClassGroup, Homework } from "@/lib/types";
import { ClipboardList, Paperclip, Plus } from "lucide-react";

export function HomeworkClient({ homework, classes }: { homework: Homework[]; classes: ClassGroup[] }) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | "pending" | "overdue">("all");
  const [toast, setToast] = useState<string | null>(null);
  const { submit, error, pending } = useFormAction(createHomeworkAction);

  const today = todayISO();
  const filtered = homework.filter((h) => {
    if (filter === "overdue") return h.due_date < today && (h.submitted_count ?? 0) < (h.assigned_count ?? 0);
    if (filter === "pending") return (h.submitted_count ?? 0) < (h.assigned_count ?? 0);
    return true;
  });

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title={t("hw.title")}
        eyebrow={`${homework.length} assigned`}
        action={
          <button className="btn-primary text-sm" onClick={() => setOpen(true)}>
            <Plus size={17} /> {t("hw.assign")}
          </button>
        }
      />

      <div className="flex gap-2">
        {(["all", "pending", "overdue"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              "rounded-pill px-4 py-2 text-xs font-bold uppercase tracking-wider transition-all",
              filter === f ? "bg-cocoa text-almond-light shadow-card" : "bg-white/65 text-cocoa hover:bg-white"
            )}
          >
            {t(f === "all" ? "common.all" : f === "pending" ? "hw.pending" : "hw.overdue")}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={t("hw.empty")}
          body={t("hw.emptyBody")}
          icon={<ClipboardList size={34} />}
          action={<button className="btn-primary" onClick={() => setOpen(true)}><Plus size={17} /> {t("hw.assign")}</button>}
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {filtered.map((h) => {
            const done = h.submitted_count ?? 0;
            const total = h.assigned_count ?? 0;
            const overdue = h.due_date < today && done < total;
            return (
              <li key={h.id}>
                <Link href={`/teacher/homework/${h.id}`} className="surface-card block p-4 transition-all hover:-translate-y-0.5 hover:shadow-lift">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap gap-1.5">
                        <Badge tone="rose">{h.subject}</Badge>
                        {h.chapter && <Badge tone="almond">{h.chapter}</Badge>}
                      </div>
                      <p className="mt-2 line-clamp-1 font-semibold text-cocoa">{h.class_name ?? t("common.all")}</p>
                      <p className="mt-1 line-clamp-2 text-xs text-cocoa-muted">{h.instructions}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <Badge tone={overdue ? "cocoa" : "blush"}>{h.due_date}</Badge>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-white/55 pt-3">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-cocoa-soft">
                      {h.attachments?.length ? <><Paperclip size={13} /> {h.attachments.length}</> : null}
                      {overdue && <span className="ml-1 rounded-pill bg-rose/30 px-2 py-0.5 text-[0.62rem] font-bold uppercase">{t("hw.overdue")}</span>}
                    </span>
                    <span className="text-xs font-bold text-cocoa">
                      {done}/{total} {t("hw.submitted")}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={t("hw.assign")}
        footer={
          <>
            <button className="btn-ghost flex-1" onClick={() => setOpen(false)}>{t("common.cancel")}</button>
            <button type="submit" form="hw-form" className="btn-primary flex-1" disabled={pending}>
              {pending ? t("common.saving") : t("common.save")}
            </button>
          </>
        }
      >
        <form
          id="hw-form"
          action={async (fd) => {
            const res = await submit(fd);
            if (res.ok) {
              setOpen(false);
              setToast("hw.assign");
              router.refresh();
            }
          }}
          className="space-y-4"
        >
          {error && <p className="rounded-pill bg-rose/25 px-4 py-2.5 text-sm font-medium text-cocoa">{t(error)}</p>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label" htmlFor="hw-subject">{t("common.subject")} *</label>
              <input id="hw-subject" name="subject" required className="field" placeholder="Mathematics" />
            </div>
            <div>
              <label className="field-label" htmlFor="hw-due">{t("hw.due")} *</label>
              <input id="hw-due" name="due_date" type="date" required min={today} defaultValue={today} className="field" />
            </div>
          </div>
          <div>
            <label className="field-label" htmlFor="hw-class">{t("nav.groups")}</label>
            <select id="hw-class" name="class_id" className="field">
              <option value="">{t("common.all")}</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="hw-chapter">{t("lessons.chapter")}</label>
            <input id="hw-chapter" name="chapter" className="field" />
          </div>
          <div>
            <label className="field-label" htmlFor="hw-instr">{t("hw.instructions")} *</label>
            <textarea id="hw-instr" name="instructions" required rows={4} className="field rounded-3xl" placeholder="Solve Exercise 8.3 Q1 to Q10. Show all steps." />
          </div>
          <p className="rounded-2xl bg-white/60 px-4 py-3 text-xs text-cocoa-muted">
            {t("hw.attach")} — file attachments are stored privately in Supabase Storage in production mode.
          </p>
        </form>
      </Sheet>

      {toast && <Toast message={t(toast)} onDone={() => setToast(null)} />}
    </div>
  );
}
