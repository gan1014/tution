"use client";

import { useFormAction } from "@/lib/hooks/use-form-action";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useT } from "@/components/providers/i18n-provider";
import { Avatar, Badge, EmptyState, SectionHeader } from "@/components/ui/primitives";
import { Sheet, Toast } from "@/components/ui/sheet";
import { submitHomeworkAction } from "@/lib/actions/parent";
import { getSignedFileUrlAction } from "@/lib/actions/storage";
import { cn, formatDate, todayISO } from "@/lib/utils";
import type { Homework, HomeworkSubmission, Student } from "@/lib/types";
import { CheckCircle2, ClipboardList, ExternalLink, FileUp, Paperclip, Star, Upload } from "lucide-react";

export function ParentHomeworkClient({
  homeworkByChild,
}: {
  homeworkByChild: { child: Student; homework: Homework[]; submissions?: HomeworkSubmission[] }[];
}) {
  const t = useT();
  const router = useRouter();
  const [submitting, setSubmitting] = useState<Homework | null>(null);
  const [childId, setChildId] = useState(homeworkByChild[0]?.child.id ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const { submit, error, pending } = useFormAction(submitHomeworkAction);

  const current = homeworkByChild.find((x) => x.child.id === childId) ?? homeworkByChild[0];
  const today = todayISO();
  const list = current?.homework ?? [];
  const submissions = current?.submissions ?? [];

  const openFile = async (path: string) => {
    const res = await getSignedFileUrlAction(path);
    if (res.ok) {
      window.open(res.url, "_blank", "noopener,noreferrer");
    } else {
      setToast(res.error);
    }
  };

  const close = () => {
    setSubmitting(null);
    setFile(null);
    setNote("");
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader title={t("parent.homework")} eyebrow={`${list.length} assigned`} />

      {/* Child selector */}
      {homeworkByChild.length > 1 && (
        <div className="flex gap-2.5">
          {homeworkByChild.map(({ child }) => (
            <button
              key={child.id}
              onClick={() => setChildId(child.id)}
              className={cn(
                "flex items-center gap-2 rounded-pill border-2 py-1.5 pl-1.5 pr-4 transition-all",
                child.id === childId ? "border-cocoa bg-cocoa text-almond-light" : "border-white/70 bg-white/60 text-cocoa"
              )}
            >
              <Avatar name={child.full_name} size="sm" />
              <span className="text-sm font-semibold">{child.full_name.split(" ")[0]}</span>
            </button>
          ))}
        </div>
      )}

      {list.length === 0 ? (
        <EmptyState title={t("hw.empty")} body="Nothing assigned right now — enjoy the break!" icon={<ClipboardList size={32} />} />
      ) : (
        <ul className="space-y-3">
          {list.map((h) => {
            const overdue = h.due_date < today;
            const sub = submissions.find((s) => s.homework_id === h.id);
            return (
              <li key={h.id} className="surface-card p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="rose">{h.subject}</Badge>
                  {h.chapter && <Badge tone="almond">{h.chapter}</Badge>}
                  <Badge tone={overdue ? "cocoa" : "blush"}>{t("hw.due")} {formatDate(h.due_date)}</Badge>
                  {overdue && !sub && <Badge tone="warning">{t("hw.overdue")}</Badge>}
                  {sub && (
                    <Badge tone={sub.status === "completed" ? "success" : sub.status === "reviewed" ? "blush" : "warning"}>
                      {t(`hw.${sub.status}`)}
                    </Badge>
                  )}
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-cocoa">{h.instructions}</p>
                {h.attachments?.length > 0 && (
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {h.attachments.map((a) => (
                      <li key={a.path}>
                        <button type="button" onClick={() => openFile(a.path)} className="chip chip-almond hover:bg-blush transition">
                          <Paperclip size={12} /> {a.label} <ExternalLink size={11} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {sub?.feedback && (
                  <p className="mt-2.5 rounded-2xl bg-blush/50 px-3 py-2 text-xs text-cocoa">
                    <Star size={11} className="mr-1 inline text-rose-deep" />
                    <b>{t("hw.feedback")}:</b> {sub.feedback}
                  </p>
                )}
                <button
                  className="btn-primary mt-3 w-full"
                  onClick={() => {
                    setChildId((prev) => prev || homeworkByChild[0].child.id);
                    setSubmitting(h);
                  }}
                >
                  <Upload size={16} /> {sub ? t("hw.submitWork") : t("hw.submitWork")}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* Submit sheet */}
      <Sheet
        open={!!submitting}
        onClose={close}
        title={t("hw.submitWork")}
        footer={
          <>
            <button className="btn-ghost flex-1" onClick={close}>{t("common.cancel")}</button>
            <button type="submit" form="submit-hw" className="btn-primary flex-1" disabled={pending}>
              {pending ? t("common.saving") : <><CheckCircle2 size={16} /> {t("common.submit")}</>}
            </button>
          </>
        }
      >
        {submitting && (
          <form
            id="submit-hw"
            action={async (fd) => {
              fd.set("homework_id", submitting.id);
              fd.set("student_id", childId);
              if (file) {
                fd.set("file", file);
                fd.set("file_name", file.name);
                fd.set("file_type", file.type);
              }
              const res = await submit(fd);
              if (res.ok) {
                close();
                setToast(res.message ?? "hw.submitted");
                router.refresh();
              }
            }}
            className="space-y-4"
          >
            {error && <p className="rounded-pill bg-rose/25 px-4 py-2.5 text-sm font-medium text-cocoa">{t(error)}</p>}

            <div className="rounded-2xl bg-white/60 px-4 py-3 text-sm text-cocoa-soft">
              <b>{submitting.subject}</b> — {submitting.instructions.slice(0, 120)}
              {submitting.instructions.length > 120 && "…"}
            </div>

            {homeworkByChild.length > 1 && (
              <div>
                <label className="field-label">{t("leave.student")} *</label>
                <select className="field" value={childId} onChange={(e) => setChildId(e.target.value)}>
                  {homeworkByChild.map(({ child }) => (
                    <option key={child.id} value={child.id}>{child.full_name}</option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <span className="field-label">{t("hw.upload")}</span>
              <label className="flex cursor-pointer flex-col items-center gap-2 rounded-card border-2 border-dashed border-cocoa/25 bg-white/50 px-5 py-6 text-center transition hover:border-rose">
                <FileUp size={26} className="text-cocoa-soft" />
                <span className="text-sm font-semibold text-cocoa">
                  {file ? file.name : "Tap to choose a photo or PDF"}
                </span>
                <span className="text-[0.68rem] text-cocoa-muted">JPG · PNG · PDF · max 10 MB</span>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*,application/pdf"
                  capture="environment"
                  className="sr-only"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>

            <div>
              <label className="field-label" htmlFor="hw-note">{t("common.message")}</label>
              <textarea id="hw-note" rows={3} className="field rounded-3xl" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Q7 was tricky, attempted anyway…" />
              <input type="hidden" name="note" value={note} />
            </div>
          </form>
        )}
      </Sheet>

      {toast && <Toast message={t(toast)} onDone={() => setToast(null)} />}
    </div>
  );
}
