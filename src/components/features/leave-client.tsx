"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/providers/i18n-provider";
import { Avatar, Badge, EmptyState, SectionHeader } from "@/components/ui/primitives";
import { Sheet, Toast } from "@/components/ui/sheet";
import { reviewLeaveAction } from "@/lib/actions/teacher";
import { cn, formatDate } from "@/lib/utils";
import type { LeaveRequest, LeaveStatus } from "@/lib/types";
import { CheckCircle2, HandHeart, XCircle } from "lucide-react";

const statusTone: Record<LeaveStatus, string> = {
  pending: "warning",
  approved: "success",
  rejected: "rose",
};

export function LeaveClient({ requests }: { requests: LeaveRequest[] }) {
  const t = useT();
  const router = useRouter();
  const [filter, setFilter] = useState<LeaveStatus | "all">("all");
  const [reviewing, setReviewing] = useState<LeaveRequest | null>(null);
  const [remarks, setRemarks] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const filtered = filter === "all" ? requests : requests.filter((r) => r.status === filter);

  const review = async (status: "approved" | "rejected") => {
    if (!reviewing) return;
    setBusy(true);
    try {
      const res = await reviewLeaveAction(reviewing.id, status, remarks || undefined);
      setReviewing(null);
      setRemarks("");
      if (res.ok) {
        setToast(status === "approved" ? "leave.approved" : "leave.rejected");
        router.refresh();
      } else {
        setToast(res.error ?? "leave.empty");
      }
    } catch {
      setToast("leave.empty");
    } finally {
      setBusy(false);
    }
  };

  const counts = {
    pending: requests.filter((r) => r.status === "pending").length,
    approved: requests.filter((r) => r.status === "approved").length,
    rejected: requests.filter((r) => r.status === "rejected").length,
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader title={t("leave.title")} eyebrow={`${counts.pending} awaiting approval`} />

      <div className="flex gap-2">
        {(["all", "pending", "approved", "rejected"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              "rounded-pill px-4 py-2 text-xs font-bold uppercase tracking-wider",
              filter === f ? "bg-cocoa text-almond-light shadow-card" : "bg-white/65 text-cocoa"
            )}
          >
            {t(f === "all" ? "common.all" : `leave.${f}`)}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState title={t("leave.empty")} body={t("leave.emptyBody")} icon={<HandHeart size={34} />} />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {filtered.map((r) => (
            <li key={r.id} className="surface-card p-4">
              <div className="flex items-center gap-3">
                <Avatar name={r.student_name ?? "?"} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-cocoa">{r.student_name}</p>
                  <p className="text-xs text-cocoa-muted">
                    {formatDate(r.start_date)}
                    {r.end_date !== r.start_date && ` → ${formatDate(r.end_date)}`}
                  </p>
                </div>
                <Badge tone={statusTone[r.status] as "rose"}>{t(`leave.${r.status}`)}</Badge>
              </div>
              <p className="mt-3 rounded-2xl bg-white/60 px-3.5 py-2.5 text-sm text-cocoa-soft">“{r.reason}”</p>
              {r.teacher_remarks && (
                <p className="mt-2 text-xs italic text-cocoa-muted">Teacher: {r.teacher_remarks}</p>
              )}
              {r.status === "pending" && (
                <button className="btn-primary mt-3 w-full" onClick={() => setReviewing(r)}>
                  {t("hw.review")}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <Sheet
        open={!!reviewing}
        onClose={() => setReviewing(null)}
        title={`${reviewing?.student_name ?? ""} · ${formatDate(reviewing?.start_date ?? "")}`}
        footer={
          <>
            <button className="btn-ghost flex-1" onClick={() => review("rejected")} disabled={busy}>
              <XCircle size={16} /> {t("leave.reject")}
            </button>
            <button className="btn-primary flex-1" onClick={() => review("approved")} disabled={busy}>
              <CheckCircle2 size={16} /> {t("leave.approve")}
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="rounded-2xl bg-white/60 px-4 py-3 text-sm text-cocoa">
            <b>{t("common.reason")}:</b> {reviewing?.reason}
          </p>
          <div>
            <label className="field-label" htmlFor="leave-remarks">{t("common.remarks")}</label>
            <textarea id="leave-remarks" rows={3} className="field rounded-3xl" value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Get well soon!" />
          </div>
          <p className="text-xs text-cocoa-muted">Approved leave is reflected in the student's attendance as “{t("att.leave")}”.</p>
        </div>
      </Sheet>

      {toast && <Toast message={t(toast)} onDone={() => setToast(null)} />}
    </div>
  );
}
