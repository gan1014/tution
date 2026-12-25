"use client";

import { useFormAction } from "@/lib/hooks/use-form-action";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/providers/i18n-provider";
import { Badge, EmptyState, SectionHeader } from "@/components/ui/primitives";
import { Sheet, Toast } from "@/components/ui/sheet";
import { createLessonAction, deleteLessonAction } from "@/lib/actions/teacher";
import { todayISO } from "@/lib/utils";
import type { ClassGroup, Lesson } from "@/lib/types";
import { BookOpen, Plus, Trash2 } from "lucide-react";

export function LessonsClient({ lessons, classes }: { lessons: Lesson[]; classes: ClassGroup[] }) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const { submit, error, pending } = useFormAction(createLessonAction);
  const [deleting, setDeleting] = useState<string | null>(null);

  const remove = async (id: string) => {
    setDeleting(id);
    try {
      const res = await deleteLessonAction(id);
      if (res.ok) {
        setToast("common.delete");
        router.refresh();
      } else {
        setToast(res.error ?? "lessons.empty");
      }
    } catch {
      setToast("lessons.empty");
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title={t("lessons.title")}
        eyebrow={`${lessons.length} recorded`}
        action={
          <button className="btn-primary text-sm" onClick={() => setOpen(true)}>
            <Plus size={17} /> {t("lessons.add")}
          </button>
        }
      />

      {lessons.length === 0 ? (
        <EmptyState title={t("lessons.empty")} body={t("lessons.emptyBody")} icon={<BookOpen size={34} />} action={<button className="btn-primary" onClick={() => setOpen(true)}><Plus size={17} /> {t("lessons.add")}</button>} />
      ) : (
        <ol className="relative space-y-3 pl-5 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-0.5 before:rounded-full before:bg-white/70">
          {lessons.map((l) => (
            <li key={l.id} className="relative">
              <span className="absolute -left-5 top-5 size-3.5 rounded-full border-2 border-blush bg-rose" aria-hidden />
              <article className="surface-card p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="rose">{l.subject}</Badge>
                      {l.chapter && <Badge tone="almond">{l.chapter}</Badge>}
                    </div>
                    <p className="mt-2 font-display text-lg font-semibold text-cocoa">{l.class_name ?? "—"}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="blush">{l.lesson_date}</Badge>
                    <button
                      onClick={() => remove(l.id)}
                      disabled={deleting === l.id}
                      className="btn-icon size-9 bg-white/70 text-cocoa-soft hover:bg-rose/30"
                      aria-label={t("common.delete")}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
                <dl className="mt-3 grid gap-2.5 text-sm sm:grid-cols-2">
                  {l.topics_taught && (
                    <div className="rounded-2xl bg-white/60 px-3.5 py-2.5">
                      <dt className="text-[0.62rem] font-bold uppercase tracking-wider text-cocoa-muted">{t("lessons.topics")}</dt>
                      <dd className="mt-0.5 text-cocoa">{l.topics_taught}</dd>
                    </div>
                  )}
                  {l.exercises_done && (
                    <div className="rounded-2xl bg-white/60 px-3.5 py-2.5">
                      <dt className="text-[0.62rem] font-bold uppercase tracking-wider text-cocoa-muted">{t("lessons.exercises")}</dt>
                      <dd className="mt-0.5 text-cocoa">{l.exercises_done}</dd>
                    </div>
                  )}
                  {l.topics_pending && (
                    <div className="rounded-2xl bg-white/60 px-3.5 py-2.5">
                      <dt className="text-[0.62rem] font-bold uppercase tracking-wider text-cocoa-muted">{t("lessons.pending")}</dt>
                      <dd className="mt-0.5 text-cocoa">{l.topics_pending}</dd>
                    </div>
                  )}
                  {l.next_lesson && (
                    <div className="rounded-2xl bg-white/60 px-3.5 py-2.5">
                      <dt className="text-[0.62rem] font-bold uppercase tracking-wider text-cocoa-muted">{t("lessons.next")}</dt>
                      <dd className="mt-0.5 text-cocoa">{l.next_lesson}</dd>
                    </div>
                  )}
                </dl>
                {l.remarks && <p className="mt-3 text-sm italic text-cocoa-soft">“{l.remarks}”</p>}
              </article>
            </li>
          ))}
        </ol>
      )}

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={t("lessons.add")}
        footer={
          <>
            <button className="btn-ghost flex-1" onClick={() => setOpen(false)}>{t("common.cancel")}</button>
            <button type="submit" form="lesson-form" className="btn-primary flex-1" disabled={pending}>
              {pending ? t("common.saving") : t("common.save")}
            </button>
          </>
        }
      >
        <form
          id="lesson-form"
          action={async (fd) => {
            const res = await submit(fd);
            if (res.ok) {
              setOpen(false);
              setToast("lessons.add");
              router.refresh();
            }
          }}
          className="space-y-4"
        >
          {error && <p className="rounded-pill bg-rose/25 px-4 py-2.5 text-sm font-medium text-cocoa">{t(error)}</p>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label" htmlFor="l-date">{t("common.date")} *</label>
              <input id="l-date" name="lesson_date" type="date" required defaultValue={todayISO()} max={todayISO()} className="field" />
            </div>
            <div>
              <label className="field-label" htmlFor="l-subject">{t("common.subject")} *</label>
              <input id="l-subject" name="subject" required className="field" placeholder="Mathematics" />
            </div>
          </div>
          <div>
            <label className="field-label" htmlFor="l-class">{t("nav.groups")}</label>
            <select id="l-class" name="class_id" className="field">
              <option value="">{t("common.all")}</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="l-chapter">{t("lessons.chapter")}</label>
            <input id="l-chapter" name="chapter" className="field" placeholder="Trigonometry" />
          </div>
          <div>
            <label className="field-label" htmlFor="l-topics">{t("lessons.topics")}</label>
            <textarea id="l-topics" name="topics_taught" rows={2} className="field rounded-3xl" placeholder="Trigonometric ratios, complementary angles…" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="field-label" htmlFor="l-ex">{t("lessons.exercises")}</label>
              <input id="l-ex" name="exercises_done" className="field" placeholder="Exercise 8.2 Q1–Q5" />
            </div>
            <div>
              <label className="field-label" htmlFor="l-pending">{t("lessons.pending")}</label>
              <input id="l-pending" name="topics_pending" className="field" placeholder="Heights and distances" />
            </div>
          </div>
          <div>
            <label className="field-label" htmlFor="l-next">{t("lessons.next")}</label>
            <input id="l-next" name="next_lesson" className="field" />
          </div>
          <div>
            <label className="field-label" htmlFor="l-remarks">{t("common.remarks")}</label>
            <textarea id="l-remarks" name="remarks" rows={2} className="field rounded-3xl" />
          </div>
        </form>
      </Sheet>

      {toast && <Toast message={t(toast)} onDone={() => setToast(null)} />}
    </div>
  );
}
