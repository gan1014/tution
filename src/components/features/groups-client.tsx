"use client";

import { useFormAction } from "@/lib/hooks/use-form-action";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/providers/i18n-provider";
import { Badge, EmptyState, SectionHeader } from "@/components/ui/primitives";
import { Sheet, Toast, ConfirmDialog } from "@/components/ui/sheet";
import { archiveGroupAction, createGroupAction } from "@/lib/actions/teacher";
import { cn } from "@/lib/utils";
import type { ClassGroup, Student } from "@/lib/types";
import { Archive, ArchiveRestore, CalendarClock, LayoutGrid, Plus, Users } from "lucide-react";

export function GroupsClient({ classes, students }: { classes: ClassGroup[]; students: Student[] }) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [archiving, setArchiving] = useState<ClassGroup | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const { submit, error, pending } = useFormAction(createGroupAction);

  const active = classes.filter((c) => !c.archived_at);
  const archived = classes.filter((c) => c.archived_at);

  const toggleArchive = async () => {
    if (!archiving) return;
    try {
      const res = await archiveGroupAction(archiving.id, !archiving.archived_at);
      setArchiving(null);
      if (res.ok) {
        setToast("groups.archiveGroup");
        router.refresh();
      } else {
        setToast(res.error ?? "groups.empty");
      }
    } catch {
      setArchiving(null);
      setToast("groups.empty");
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title={t("groups.title")}
        eyebrow={`${active.length} active`}
        action={
          <button className="btn-primary text-sm" onClick={() => setOpen(true)}>
            <Plus size={17} /> {t("groups.add")}
          </button>
        }
      />

      {classes.length === 0 ? (
        <EmptyState title={t("groups.empty")} body={t("groups.emptyBody")} icon={<LayoutGrid size={34} />} action={<button className="btn-primary" onClick={() => setOpen(true)}><Plus size={17} /> {t("groups.add")}</button>} />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {active.map((c) => (
            <li key={c.id} className="surface-card relative overflow-hidden p-5">
              <div className="quarter-circle -right-8 -top-8 size-24 bg-blush/60" aria-hidden />
              <div className="relative">
                <div className="flex items-start justify-between gap-2">
                  <span className="flex size-11 items-center justify-center rounded-full bg-cocoa text-almond-light">
                    <Users size={19} />
                  </span>
                  <button
                    className="btn-icon size-9 bg-white/70 text-cocoa-soft hover:bg-rose/30"
                    onClick={() => setArchiving(c)}
                    aria-label={t("groups.archiveGroup")}
                  >
                    <Archive size={15} />
                  </button>
                </div>
                <h3 className="mt-3 font-display text-lg font-semibold leading-snug text-cocoa">{c.name}</h3>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {c.subjects.map((s) => (
                    <Badge key={s} tone="almond">{s}</Badge>
                  ))}
                </div>
                {c.schedule && (
                  <p className="mt-3 flex items-center gap-1.5 text-xs text-cocoa-muted">
                    <CalendarClock size={13} /> {c.schedule}
                  </p>
                )}
                <p className="mt-2 text-sm font-bold text-cocoa">
                  {c.member_count ?? 0} {t("groups.members").toLowerCase()}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {archived.length > 0 && (
        <section>
          <SectionHeader title={t("students.archived")} />
          <ul className="space-y-2.5">
            {archived.map((c) => (
              <li key={c.id} className="surface-card flex items-center gap-3 px-4 py-3.5 opacity-75">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-cocoa">{c.name}</p>
                  <p className="text-xs text-cocoa-muted">{c.member_count ?? 0} {t("groups.members").toLowerCase()}</p>
                </div>
                <button
                  className="btn-ghost text-xs"
                  onClick={async () => {
                    await archiveGroupAction(c.id, false);
                    setToast("students.unarchive");
                    router.refresh();
                  }}
                >
                  <ArchiveRestore size={14} /> {t("students.unarchive")}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={t("groups.add")}
        footer={
          <>
            <button className="btn-ghost flex-1" onClick={() => setOpen(false)}>{t("common.cancel")}</button>
            <button type="submit" form="group-form" className="btn-primary flex-1" disabled={pending}>
              {pending ? t("common.saving") : t("common.save")}
            </button>
          </>
        }
      >
        <form
          id="group-form"
          action={async (fd) => {
            fd.set("student_ids", selected.join(","));
            const res = await submit(fd);
            if (res.ok) {
              setOpen(false);
              setSelected([]);
              setToast("groups.add");
              router.refresh();
            }
          }}
          className="space-y-4"
        >
          {error && <p className="rounded-pill bg-rose/25 px-4 py-2.5 text-sm font-medium text-cocoa">{t(error)}</p>}
          <div>
            <label className="field-label" htmlFor="g-name">{t("common.name")} *</label>
            <input id="g-name" name="name" required className="field" placeholder="Class 10 — Maths & Science" />
          </div>
          <div>
            <label className="field-label" htmlFor="g-subjects">{t("groups.subjects")} *</label>
            <input id="g-subjects" name="subjects" required className="field" placeholder="Mathematics, Science" />
            <p className="mt-1.5 text-xs text-cocoa-muted">Comma separated</p>
          </div>
          <div>
            <label className="field-label" htmlFor="g-schedule">{t("groups.schedule")}</label>
            <input id="g-schedule" name="schedule" className="field" placeholder="Mon · Wed · Fri · 5:00 PM" />
          </div>
          <div>
            <label className="field-label">{t("groups.members")} <span className="normal-case tracking-normal">({selected.length})</span></label>
            <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-2xl bg-white/55 p-3">
              {students.map((s) => (
                <label key={s.id} className="flex cursor-pointer items-center gap-3 rounded-pill px-3 py-2 hover:bg-white/75">
                  <input
                    type="checkbox"
                    checked={selected.includes(s.id)}
                    onChange={(e) => setSelected((p) => (e.target.checked ? [...p, s.id] : p.filter((x) => x !== s.id)))}
                    className="size-4.5 accent-[#FF76AA]"
                  />
                  <span className="text-sm text-cocoa">{s.full_name}</span>
                  <span className="ml-auto text-xs text-cocoa-muted">{s.standard ? `Std ${s.standard}` : ""}</span>
                </label>
              ))}
              {students.length === 0 && <p className="px-2 py-3 text-sm text-cocoa-muted">{t("students.empty")}</p>}
            </div>
          </div>
        </form>
      </Sheet>

      <ConfirmDialog
        open={!!archiving}
        onClose={() => setArchiving(null)}
        onConfirm={toggleArchive}
        title={t("groups.archiveGroup")}
        message={`${archiving?.name} — ${archiving?.archived_at ? t("students.unarchive") : t("groups.archiveGroup")}?`}
        confirmLabel={t("common.confirm")}
        destructive
      />

      {toast && <Toast message={t(toast)} onDone={() => setToast(null)} />}
    </div>
  );
}
