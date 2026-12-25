"use client";

import { useFormAction } from "@/lib/hooks/use-form-action";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/providers/i18n-provider";
import { Badge, EmptyState, SectionHeader } from "@/components/ui/primitives";
import { Sheet, Toast } from "@/components/ui/sheet";
import { createAnnouncementAction } from "@/lib/actions/teacher";
import { cn, formatDate } from "@/lib/utils";
import { whatsappLink } from "@/lib/utils";
import type { Announcement, AnnouncementKind, ClassGroup, Student } from "@/lib/types";
import { Copy, Megaphone, Plus, Send } from "lucide-react";

const kinds: AnnouncementKind[] = ["general", "holiday", "exam", "cancellation", "fee_reminder", "instruction", "special"];

/** Reusable message templates — copy or open in WhatsApp. */
const templates: Record<AnnouncementKind, string> = {
  general: "Dear parents, please note the following update from The Girls tuition…",
  holiday: "Dear parents, classes will be suspended for the holiday. Classes resume as usual afterwards. — The Girls",
  exam: "Dear parents, the upcoming test schedule is as follows. Please ensure your child prepares well. — The Girls",
  cancellation: "Dear parents, today's class stands cancelled due to unavoidable circumstances. — The Girls",
  fee_reminder: "Dear parents, a gentle reminder to clear the pending tuition fee at the earliest. Receipts are issued immediately. — The Girls",
  instruction: "Dear parents, important: please ensure your child carries the completed worksheet tomorrow. — The Girls",
  special: "Dear parents, a special update from The Girls…",
};

export function AnnouncementsClient({
  announcements,
  classes,
  students,
}: {
  announcements: Announcement[];
  classes: ClassGroup[];
  students: Student[];
}) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<AnnouncementKind>("general");
  const [audience, setAudience] = useState<"all" | "classes" | "students">("all");
  const [targets, setTargets] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const { submit, error, pending } = useFormAction(createAnnouncementAction);

  const waNumber = process.env.NEXT_PUBLIC_TEACHER_WHATSAPP;

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setToast("common.copied");
    } catch {
      setToast("common.copy");
    }
  };

  const kindTone = (k: AnnouncementKind) =>
    k === "fee_reminder" ? "warning" : k === "holiday" || k === "exam" ? "rose" : k === "cancellation" ? "cocoa" : "blush";

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title={t("ann.title")}
        eyebrow={`${announcements.length} published`}
        action={
          <button className="btn-primary text-sm" onClick={() => setOpen(true)}>
            <Plus size={17} /> {t("ann.create")}
          </button>
        }
      />

      {/* Reusable templates */}
      <section>
        <SectionHeader title={t("ann.templates")} eyebrow="Copy or share" />
        <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3">
          {kinds.map((k) => {
            const link = whatsappLink(waNumber, templates[k]);
            return (
              <article key={k} className="w-64 shrink-0 rounded-card border border-white/60 bg-white/55 p-4 sm:w-auto">
                <Badge tone={kindTone(k)}>{t(`ann.${k}`)}</Badge>
                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-cocoa-muted">{templates[k]}</p>
                <div className="mt-3 flex gap-2">
                  <button className="btn-ghost flex-1 !min-h-0 !rounded-pill py-1.5 text-[0.68rem]" onClick={() => copy(templates[k])}>
                    <Copy size={12} /> {t("common.copy")}
                  </button>
                  {link && (
                    <a href={link} target="_blank" rel="noopener noreferrer" className="btn-primary flex-1 !min-h-0 !rounded-pill px-2 py-1.5 text-[0.68rem]">
                      <Send size={12} /> WhatsApp
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {announcements.length === 0 ? (
        <EmptyState title={t("ann.empty")} body={t("ann.emptyBody")} icon={<Megaphone size={34} />} action={<button className="btn-primary" onClick={() => setOpen(true)}><Plus size={17} /> {t("ann.create")}</button>} />
      ) : (
        <ul className="space-y-3">
          {announcements.map((a) => (
            <li key={a.id} className="surface-card p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={kindTone(a.kind)}>{t(`ann.${a.kind}`)}</Badge>
                <Badge tone="almond">
                  {a.audience === "all" ? t("ann.allParents") : a.audience === "classes" ? t("ann.selectedGroups") : t("ann.selectedStudents")}
                </Badge>
                <time className="ml-auto text-[0.66rem] font-semibold uppercase tracking-wider text-cocoa-muted">
                  {formatDate(a.created_at.slice(0, 10))}
                </time>
              </div>
              <h3 className="mt-2.5 font-display text-lg font-semibold text-cocoa">{a.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-cocoa-soft">{a.body}</p>
              <div className="mt-3 flex gap-2">
                <button className="btn-ghost text-xs" onClick={() => copy(`${a.title}\n\n${a.body}`)}>
                  <Copy size={13} /> {t("common.copy")}
                </button>
                {whatsappLink(waNumber, `${a.title}\n\n${a.body}`) && (
                  <a href={whatsappLink(waNumber, `${a.title}\n\n${a.body}`)!} target="_blank" rel="noopener noreferrer" className="btn-primary text-xs">
                    <Send size={13} /> WhatsApp
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={t("ann.create")}
        footer={
          <>
            <button className="btn-ghost flex-1" onClick={() => setOpen(false)}>{t("common.cancel")}</button>
            <button type="submit" form="ann-form" className="btn-primary flex-1" disabled={pending}>
              {pending ? t("common.saving") : t("common.send")}
            </button>
          </>
        }
      >
        <form
          id="ann-form"
          action={async (fd) => {
            fd.set("kind", kind);
            fd.set("audience", audience);
            fd.set("target_ids", targets.join(","));
            const res = await submit(fd);
            if (res.ok) {
              setOpen(false);
              setToast("ann.create");
              router.refresh();
            }
          }}
          className="space-y-4"
        >
          {error && <p className="rounded-pill bg-rose/25 px-4 py-2.5 text-sm font-medium text-cocoa">{t(error)}</p>}
          <div>
            <label className="field-label" htmlFor="ann-title">{t("common.name")} *</label>
            <input id="ann-title" name="title" required className="field" placeholder="Pongal holiday — Jan 14 to 16" />
          </div>
          <div>
            <label className="field-label">{t("ann.kind")} *</label>
            <div className="flex flex-wrap gap-2">
              {kinds.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKind(k)}
                  className={cn("rounded-pill px-3.5 py-2 text-[0.68rem] font-bold", kind === k ? "bg-cocoa text-almond-light" : "bg-white/60 text-cocoa")}
                >
                  {t(`ann.${k}`)}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="field-label" htmlFor="ann-body">{t("common.message")} *</label>
            <textarea id="ann-body" name="body" required rows={4} className="field rounded-3xl" placeholder="Write the announcement…" />
            <button
              type="button"
              className="mt-2 text-xs font-bold text-cocoa-soft hover:text-cocoa"
              onClick={() => {
                const ta = document.getElementById("ann-body") as HTMLTextAreaElement;
                ta.value = templates[kind];
              }}
            >
              ↳ {t("ann.templates")}: {t(`ann.${kind}`)}
            </button>
          </div>
          <div>
            <label className="field-label">{t("ann.audience")} *</label>
            <div className="grid grid-cols-3 gap-2">
              {(["all", "classes", "students"] as const).map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => {
                    setAudience(a);
                    setTargets([]);
                  }}
                  className={cn("rounded-pill border-2 px-2 py-2.5 text-[0.68rem] font-bold", audience === a ? "border-cocoa bg-cocoa text-almond-light" : "border-white/70 bg-white/50 text-cocoa")}
                >
                  {t(a === "all" ? "ann.allParents" : a === "classes" ? "ann.selectedGroups" : "ann.selectedStudents")}
                </button>
              ))}
            </div>
          </div>
          {audience !== "all" && (
            <div className="max-h-44 space-y-2 overflow-y-auto rounded-2xl bg-white/55 p-3">
              {(audience === "classes" ? classes : students).map((item) => (
                <label key={item.id} className="flex cursor-pointer items-center gap-3 rounded-pill px-3 py-2 hover:bg-white/70">
                  <input
                    type="checkbox"
                    checked={targets.includes(item.id)}
                    onChange={(e) =>
                      setTargets((prev) => (e.target.checked ? [...prev, item.id] : prev.filter((x) => x !== item.id)))
                    }
                    className="size-4.5 accent-[#FF76AA]"
                  />
                  <span className="text-sm text-cocoa">
                    {"name" in item ? item.name : (item as { full_name: string }).full_name}
                  </span>
                </label>
              ))}
            </div>
          )}
        </form>
      </Sheet>

      {toast && <Toast message={t(toast)} onDone={() => setToast(null)} />}
    </div>
  );
}
