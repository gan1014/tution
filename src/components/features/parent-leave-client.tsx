"use client";

import { useFormAction } from "@/lib/hooks/use-form-action";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/providers/i18n-provider";
import { Avatar, Badge, EmptyState, SectionHeader } from "@/components/ui/primitives";
import { Sheet, Toast } from "@/components/ui/sheet";
import { createLeaveAction } from "@/lib/actions/parent";
import { cn, todayISO } from "@/lib/utils";
import type { LeaveRequest, LeaveStatus, Student } from "@/lib/types";
import { HandHeart, Plus } from "lucide-react";

const statusTone: Record<LeaveStatus, string> = {
  pending: "warning",
  approved: "success",
  rejected: "rose",
};

export function ParentLeaveClient({
  requests,
  children,
}: {
  requests: LeaveRequest[];
  children: Student[];
}) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const { submit, error, pending } = useFormAction(createLeaveAction);

  const today = todayISO();

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title={t("leave.title")}
        eyebrow={`${requests.filter((r) => r.status === "pending").length} pending`}
        action={
          children.length > 0 && (
            <button className="btn-primary text-sm" onClick={() => setOpen(true)}>
              <Plus size={17} /> {t("leave.request")}
            </button>
          )
        }
      />

      {requests.length === 0 ? (
        <EmptyState title={t("leave.empty")} body={t("leave.emptyBody")} icon={<HandHeart size={32} />} action={
          children.length > 0 ? <button className="btn-primary" onClick={() => setOpen(true)}><Plus size={17} /> {t("leave.request")}</button> : undefined
        } />
      ) : (
        <ul className="space-y-3">
          {requests.map((r) => (
            <li key={r.id} className="surface-card p-4">
              <div className="flex items-center gap-3">
                <Avatar name={r.student_name ?? "?"} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-cocoa">{r.student_name}</p>
                  <p className="text-xs text-cocoa-muted">
                    {r.start_date}
                    {r.end_date !== r.start_date && ` → ${r.end_date}`}
                  </p>
                </div>
                <Badge tone={statusTone[r.status] as "rose"}>{t(`leave.${r.status}`)}</Badge>
              </div>
              <p className="mt-2.5 rounded-2xl bg-white/60 px-3.5 py-2.5 text-sm text-cocoa-soft">“{r.reason}”</p>
              {r.teacher_remarks && (
                <p className="mt-2 text-xs italic text-cocoa-muted">Teacher: {r.teacher_remarks}</p>
              )}
            </li>
          ))}
        </ul>
      )}

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={t("leave.request")}
        footer={
          <>
            <button className="btn-ghost flex-1" onClick={() => setOpen(false)}>{t("common.cancel")}</button>
            <button type="submit" form="leave-form" className="btn-primary flex-1" disabled={pending}>
              {pending ? t("common.saving") : t("common.submit")}
            </button>
          </>
        }
      >
        <form
          id="leave-form"
          action={async (fd) => {
            const res = await submit(fd);
            if (res.ok) {
              setOpen(false);
              setToast(res.message ?? "leave.request");
              router.refresh();
            }
          }}
          className="space-y-4"
        >
          {error && <p className="rounded-pill bg-rose/25 px-4 py-2.5 text-sm font-medium text-cocoa">{t(error)}</p>}
          <div>
            <label className="field-label" htmlFor="lv-child">{t("leave.student")} *</label>
            <select id="lv-child" name="student_id" required className="field">
              {children.map((c) => (
                <option key={c.id} value={c.id}>{c.full_name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label" htmlFor="lv-from">{t("leave.startDate")} *</label>
              <input id="lv-from" name="start_date" type="date" required min={today} defaultValue={today} className="field" />
            </div>
            <div>
              <label className="field-label" htmlFor="lv-to">{t("leave.endDate")} *</label>
              <input id="lv-to" name="end_date" type="date" required min={today} defaultValue={today} className="field" />
            </div>
          </div>
          <div>
            <label className="field-label" htmlFor="lv-reason">{t("common.reason")} *</label>
            <textarea id="lv-reason" name="reason" required rows={3} className="field rounded-3xl" placeholder="Family function out of station." />
          </div>
        </form>
      </Sheet>

      {toast && <Toast message={t(toast)} onDone={() => setToast(null)} />}
    </div>
  );
}
