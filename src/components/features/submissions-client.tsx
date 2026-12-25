"use client";

import { useFormAction } from "@/lib/hooks/use-form-action";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/providers/i18n-provider";
import { Avatar, Badge, SectionHeader } from "@/components/ui/primitives";
import { Sheet, Toast } from "@/components/ui/sheet";
import { reviewSubmissionAction } from "@/lib/actions/teacher";
import { getSignedFileUrlAction } from "@/lib/actions/storage";
import { cn, formatDate, todayISO } from "@/lib/utils";
import type { Homework, HomeworkSubmission, Student } from "@/lib/types";
import { ArrowLeft, CheckCircle2, ExternalLink, FileImage, Star } from "lucide-react";

export function SubmissionsClient({
  homework,
  submissions,
  members,
}: {
  homework: Homework;
  submissions: HomeworkSubmission[];
  members: Student[];
}) {
  const t = useT();
  const router = useRouter();
  const [reviewing, setReviewing] = useState<HomeworkSubmission | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const { submit, error, pending } = useFormAction(reviewSubmissionAction);

  const submittedIds = new Set(submissions.map((s) => s.student_id));
  const pendingList = members.filter((m) => !submittedIds.has(m.id));
  const overdue = homework.due_date < todayISO();

  const openFile = async (path: string) => {
    const res = await getSignedFileUrlAction(path);
    if (res.ok) {
      window.open(res.url, "_blank", "noopener,noreferrer");
    } else {
      setToast(res.error);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <button onClick={() => router.back()} className="inline-flex items-center gap-1.5 text-sm font-semibold text-cocoa-soft hover:text-cocoa">
        <ArrowLeft size={16} /> {t("hw.title")}
      </button>

      <section className="surface-cocoa relative overflow-hidden p-5 sm:p-6">
        <div className="quarter-circle -right-10 -top-10 size-36 bg-rose/85" aria-hidden />
        <div className="relative">
          <div className="flex flex-wrap gap-1.5">
            <span className="chip bg-almond/20 text-almond-light">{homework.subject}</span>
            {homework.chapter && <span className="chip bg-almond/20 text-almond-light">{homework.chapter}</span>}
            <span className={cn("chip", overdue ? "bg-rose text-cocoa" : "bg-almond/20 text-almond-light")}>
              {t("hw.due")} {formatDate(homework.due_date)}
            </span>
          </div>
          <h1 className="mt-3 font-display text-2xl font-semibold text-almond-light">{homework.class_name ?? t("common.all")}</h1>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-almond/80">{homework.instructions}</p>
          <div className="mt-4 flex gap-4 text-sm text-almond-light">
            <span className="font-bold">{submissions.length}/{members.length || homework.assigned_count} {t("hw.submitted")}</span>
          </div>
        </div>
      </section>

      {homework.attachments?.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {homework.attachments.map((a) => (
            <li key={a.path}>
              <button type="button" onClick={() => openFile(a.path)} className="chip chip-almond hover:bg-blush transition">
                <FileImage size={13} /> {a.label} <ExternalLink size={11} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Submissions */}
      <section>
        <SectionHeader title={t("hw.submissions")} eyebrow={`${submissions.length} received`} />
        {submissions.length === 0 ? (
          <p className="surface-card px-4 py-5 text-sm text-cocoa-muted">No submissions yet.</p>
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {submissions.map((s) => {
              const stu = members.find((m) => m.id === s.student_id);
              return (
                <li key={s.id} className="surface-card p-4">
                  <div className="flex items-center gap-3">
                    <Avatar name={stu?.full_name ?? "?"} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-cocoa">{stu?.full_name ?? "—"}</p>
                      <p className="text-xs text-cocoa-muted">
                        {t("hw.submittedOn")} {formatDate(s.submitted_at.slice(0, 10))}
                      </p>
                    </div>
                    <Badge tone={s.status === "completed" ? "success" : s.status === "reviewed" ? "blush" : "warning"}>
                      {t(`hw.${s.status}`)}
                    </Badge>
                  </div>
                  {s.files.length > 0 && (
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {s.files.map((f) => (
                        <li key={f.path}>
                          <button type="button" onClick={() => openFile(f.path)} className="chip chip-almond hover:bg-blush transition">
                            <FileImage size={13} /> {f.label} <ExternalLink size={11} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {s.note && <p className="mt-2 text-xs italic text-cocoa-soft">“{s.note}”</p>}
                  {s.feedback && (
                    <p className="mt-2 rounded-2xl bg-blush/50 px-3 py-2 text-xs text-cocoa">
                      <Star size={11} className="mr-1 inline text-rose-deep" />
                      {s.feedback}
                    </p>
                  )}
                  <button className="btn-ghost mt-3 w-full text-sm" onClick={() => setReviewing(s)}>
                    {t("hw.review")}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Not yet submitted */}
      {pendingList.length > 0 && (
        <section>
          <SectionHeader title={t("hw.pending")} eyebrow={`${pendingList.length} students`} />
          <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {pendingList.map((m) => (
              <li key={m.id} className="surface-card flex items-center gap-3 px-4 py-3">
                <Avatar name={m.full_name} size="sm" />
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-cocoa">{m.full_name}</span>
                <Badge tone={overdue ? "rose" : "muted"}>{overdue ? t("hw.overdue") : t("hw.pending")}</Badge>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Review sheet */}
      <Sheet
        open={!!reviewing}
        onClose={() => setReviewing(null)}
        title={`${t("hw.review")} · ${members.find((m) => m.id === reviewing?.student_id)?.full_name ?? ""}`}
        footer={
          <>
            <button className="btn-ghost flex-1" onClick={() => setReviewing(null)}>{t("common.cancel")}</button>
            <button type="submit" form="review-form" className="btn-primary flex-1" disabled={pending}>
              {pending ? t("common.saving") : <><CheckCircle2 size={16} /> {t("hw.review")}</>}
            </button>
          </>
        }
      >
        {reviewing && (
          <form
            id="review-form"
            action={async (fd) => {
              const res = await submit(fd);
              if (res.ok) {
                setReviewing(null);
                setToast("hw.reviewed");
                router.refresh();
              }
            }}
            className="space-y-4"
          >
            <input type="hidden" name="submission_id" value={reviewing.id} />
            {error && <p className="rounded-pill bg-rose/25 px-4 py-2.5 text-sm font-medium text-cocoa">{t(error)}</p>}
            <div>
              <label className="field-label" htmlFor="fb">{t("hw.feedback")}</label>
              <textarea id="fb" name="feedback" rows={4} className="field rounded-3xl" placeholder="Good attempt — revise Q7 tomorrow." defaultValue={reviewing.feedback ?? ""} />
            </div>
            <div>
              <label className="field-label">{t("common.status")}</label>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="cursor-pointer">
                  <input type="radio" name="status" value="reviewed" defaultChecked className="peer sr-only" />
                  <span className="block rounded-pill border-2 border-white/70 bg-white/50 px-4 py-2.5 text-center text-sm font-bold peer-checked:border-rose peer-checked:bg-rose/30">
                    {t("hw.reviewed")}
                  </span>
                </label>
                <label className="cursor-pointer">
                  <input type="radio" name="status" value="completed" className="peer sr-only" />
                  <span className="block rounded-pill border-2 border-white/70 bg-white/50 px-4 py-2.5 text-center text-sm font-bold peer-checked:border-cocoa peer-checked:bg-cocoa peer-checked:text-almond-light">
                    {t("hw.completed")}
                  </span>
                </label>
              </div>
            </div>
          </form>
        )}
      </Sheet>

      {toast && <Toast message={t(toast)} onDone={() => setToast(null)} />}
    </div>
  );
}
