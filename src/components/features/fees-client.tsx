"use client";

import { useFormAction } from "@/lib/hooks/use-form-action";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useT } from "@/components/providers/i18n-provider";
import { Avatar, Badge, EmptyState, SectionHeader } from "@/components/ui/primitives";
import { Sheet, Toast, ConfirmDialog } from "@/components/ui/sheet";
import { generateFeesAction, recordPaymentAction, verifyPaymentAction } from "@/lib/actions/teacher";
import { getSignedFileUrlAction } from "@/lib/actions/storage";
import { cn, formatDate, inr, todayISO } from "@/lib/utils";
import type { FeePeriod, Payment, Student } from "@/lib/types";
import { BadgeCheck, Coins, ExternalLink, Printer, Receipt, XCircle } from "lucide-react";

type Tab = "periods" | "payments" | "verify";

export function FeeClientImpl({
  periods,
  payments,
  students,
  initialStatus,
}: {
  periods: FeePeriod[];
  payments: Payment[];
  students: Student[];
  initialStatus: string;
}) {
  const t = useT();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("periods");
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [payOpen, setPayOpen] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [receipt, setReceipt] = useState<Payment | null>(null);
  const [verifying, setVerifying] = useState<Payment | null>(null);
  const [rejecting, setRejecting] = useState<Payment | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [genPending, setGenPending] = useState(false);
  const { submit, pending: payPending, error: payError } = useFormAction(recordPaymentAction);

  const totalDue = periods
    .filter((p) => p.status !== "paid")
    .reduce((a, p) => a + (p.balance ?? Math.max(0, p.amount - p.discount - (p.paid_amount ?? 0))), 0);
  const collected = payments.filter((p) => p.verification === "verified").reduce((a, p) => a + p.amount, 0);
  const pendingVerify = payments.filter((p) => p.verification === "pending");

  const month = todayISO().slice(0, 7);
  const generate = async () => {
    setGenPending(true);
    try {
      const res = await generateFeesAction(month);
      if (res.ok) {
        setToast("fees.generate");
        router.refresh();
      } else {
        setToast(res.error ?? "fees.empty");
      }
    } catch {
      setToast("fees.empty");
    } finally {
      setGenPending(false);
    }
  };

  const verify = async (approve: boolean) => {
    if (!verifying) return;
    const res = await verifyPaymentAction(verifying.id, approve);
    setVerifying(null);
    if (res.ok) {
      setToast(approve ? "fees.verified" : "fees.rejected");
      router.refresh();
    } else if (res && "error" in res) setToast(res.error);
  };

  const reject = async () => {
    if (!rejecting) return;
    const reason = rejectReason.trim();
    if (!reason) {
      setToast("Rejection reason is required");
      return;
    }
    const res = await verifyPaymentAction(rejecting.id, false, reason);
    setRejecting(null);
    setRejectReason("");
    if (res.ok) {
      setToast("fees.rejected");
      router.refresh();
    } else if (res && "error" in res) setToast(res.error);
  };

  const openProof = async (path: string) => {
    const res = await getSignedFileUrlAction(path);
    if (res.ok) {
      window.open(res.url, "_blank", "noopener,noreferrer");
    } else {
      setToast(res.error);
    }
  };

  const filteredPeriods = useMemo(
    () => (statusFilter === "all" ? periods : periods.filter((p) => p.status === statusFilter)),
    [periods, statusFilter]
  );

  const statusTone = (s: string) => (s === "paid" ? "success" : s === "overdue" ? "rose" : s === "partial" ? "warning" : "muted");

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title={t("fees.title")}
        eyebrow={`${inr(collected)} ${t("fees.collected").toLowerCase()} · ${inr(totalDue)} ${t("fees.outstanding").toLowerCase()}`}
        action={
          <div className="flex gap-2">
            <button className="btn-ghost text-sm" onClick={generate} disabled={genPending}>
              <Coins size={15} /> {genPending ? "…" : t("fees.generate")}
            </button>
            <button className="btn-primary text-sm" onClick={() => setPayOpen(true)}>
              {t("fees.record")}
            </button>
          </div>
        }
      />

      {/* Summary tiles */}
      <div className="grid grid-cols-3 gap-3">
        <div className="surface-card p-4 text-center">
          <p className="eyebrow">{t("fees.collected")}</p>
          <p className="mt-1 font-display text-2xl font-semibold text-cocoa">{inr(collected)}</p>
        </div>
        <div className="rounded-card border border-rose/40 bg-rose/15 p-4 text-center shadow-card">
          <p className="eyebrow">{t("fees.outstanding")}</p>
          <p className="mt-1 font-display text-2xl font-semibold text-cocoa">{inr(totalDue)}</p>
        </div>
        <div className="surface-card p-4 text-center">
          <p className="eyebrow">{t("fees.pendingVerify")}</p>
          <p className="mt-1 font-display text-2xl font-semibold text-cocoa">{pendingVerify.length}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2" role="tablist">
        {([
          ["periods", "fees.period"],
          ["payments", "fees.history"],
          ["verify", "fees.verify"],
        ] as const).map(([id, key]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              "rounded-pill px-4 py-2 text-xs font-bold uppercase tracking-wider transition-all",
              tab === id ? "bg-cocoa text-almond-light shadow-card" : "bg-white/65 text-cocoa"
            )}
          >
            {t(key)}
            {id === "verify" && pendingVerify.length > 0 && (
              <span className="ml-1.5 inline-flex size-5 items-center justify-center rounded-full bg-rose text-[0.6rem] text-cocoa">{pendingVerify.length}</span>
            )}
          </button>
        ))}
      </div>

      {/* ---- Fee periods ---- */}
      {tab === "periods" && (
        <div className="space-y-4">
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
            {["all", "pending", "partial", "paid", "overdue"].map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={cn("shrink-0 rounded-pill px-4 py-2 text-xs font-bold", statusFilter === s ? "bg-rose text-cocoa" : "bg-white/65 text-cocoa")}
              >
                {t(s === "all" ? "common.all" : `fees.${s}Status`)}
              </button>
            ))}
          </div>
          {filteredPeriods.length === 0 ? (
            <EmptyState title={t("fees.empty")} body={t("fees.emptyBody")} icon={<Coins size={34} />} action={<button className="btn-primary" onClick={generate} disabled={genPending}>{t("fees.generate")}</button>} />
          ) : (
            <ul className="grid gap-3 lg:grid-cols-2">
              {filteredPeriods.map((fp) => (
                <li key={fp.id} className="surface-card p-4">
                  <div className="flex items-center gap-3">
                    <Avatar name={fp.student_name ?? "?"} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-cocoa">{fp.student_name}</p>
                      <p className="text-xs text-cocoa-muted">{fp.label} · {t("fees.dueDate")} {formatDate(fp.due_date)}</p>
                    </div>
                    <Badge tone={statusTone(fp.status) as "rose"}>{t(`fees.${fp.status}Status`)}</Badge>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/55 pt-3 text-center">
                    <div>
                      <p className="text-[0.6rem] font-bold uppercase tracking-wider text-cocoa-muted">{t("common.total")}</p>
                      <p className="text-sm font-bold text-cocoa">{inr(fp.amount - fp.discount)}</p>
                    </div>
                    <div>
                      <p className="text-[0.6rem] font-bold uppercase tracking-wider text-cocoa-muted">{t("common.paid")}</p>
                      <p className="text-sm font-bold text-cocoa">{inr(fp.paid_amount ?? 0)}</p>
                    </div>
                    <div>
                      <p className="text-[0.6rem] font-bold uppercase tracking-wider text-cocoa-muted">{t("common.balance")}</p>
                      <p className="text-sm font-bold text-rose-deep">{inr(fp.balance ?? 0)}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* ---- Payments ---- */}
      {tab === "payments" && (
        <ul className="space-y-2.5">
          {payments.length === 0 ? (
            <li><EmptyState title={t("fees.empty")} body={t("fees.emptyBody")} /></li>
          ) : (
            payments.map((p) => (
              <li key={p.id} className="surface-card flex items-center gap-3 px-4 py-3.5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-blush text-cocoa">
                  <Receipt size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-cocoa">{p.student_name}</p>
                  <p className="text-xs text-cocoa-muted">
                    {formatDate(p.paid_on)} · {t(`fees.${p.method}`)}{p.reference ? ` · ${p.reference}` : ""}
                  </p>
                  {p.notes && <p className="mt-0.5 text-xs italic text-cocoa-soft">{p.notes}</p>}
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-cocoa">{inr(p.amount)}</p>
                  <Badge tone={p.verification === "verified" ? "success" : p.verification === "rejected" ? "rose" : "warning"}>
                    {t(p.verification === "verified" ? "fees.verified" : p.verification === "rejected" ? "fees.rejected" : "fees.pendingVerify")}
                  </Badge>
                </div>
                {p.verification === "verified" && (
                  <button className="btn-icon size-9 bg-white/70 text-cocoa" onClick={() => setReceipt(p)} aria-label={t("fees.receipt")}>
                    <Printer size={15} />
                  </button>
                )}
              </li>
            ))
          )}
        </ul>
      )}

      {/* ---- Verification queue ---- */}
      {tab === "verify" && (
        <div className="space-y-3">
          <p className="rounded-2xl bg-blush/60 px-4 py-3 text-xs leading-relaxed text-cocoa">
            {t("fees.parentNote")}
          </p>
          {pendingVerify.length === 0 ? (
            <EmptyState title={t("fees.verified")} body="Nothing awaiting your verification." icon={<BadgeCheck size={34} />} />
          ) : (
            pendingVerify.map((p) => (
              <article key={p.id} className="surface-card p-4">
                <div className="flex items-center gap-3">
                  <Avatar name={p.student_name ?? "?"} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-cocoa">{p.student_name}</p>
                    <p className="text-xs text-cocoa-muted">
                      {formatDate(p.paid_on)} · {t(`fees.${p.method}`)}{p.reference ? ` · ${p.reference}` : ""}
                    </p>
                    {p.notes && <p className="mt-0.5 text-xs italic text-cocoa-soft">“{p.notes}”</p>}
                  </div>
                  <p className="font-display text-2xl font-semibold text-cocoa">{inr(p.amount)}</p>
                </div>
                {p.proofs && p.proofs.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {p.proofs.map((pr) => (
                      <li key={pr.path}>
                        <button
                          type="button"
                          onClick={() => openProof(pr.path)}
                          className="chip chip-almond hover:bg-blush transition"
                        >
                          <ExternalLink size={12} /> {pr.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-4 flex gap-2.5">
                  <button className="btn-primary flex-1" onClick={() => setVerifying(p)}>
                    <BadgeCheck size={16} /> {t("fees.verify")}
                  </button>
                  <button className="btn-ghost flex-1" onClick={() => { setRejectReason(""); setRejecting(p); }}>
                    <XCircle size={16} /> {t("leave.reject")}
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {/* Record payment sheet */}
      <Sheet
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title={t("fees.record")}
        footer={
          <>
            <button className="btn-ghost flex-1" onClick={() => setPayOpen(false)}>{t("common.cancel")}</button>
            <button type="submit" form="pay-form" className="btn-primary flex-1" disabled={payPending}>
              {payPending ? t("common.saving") : t("common.save")}
            </button>
          </>
        }
      >
        <form
          id="pay-form"
          action={async (fd) => {
            const res = await submit(fd);
            if (res.ok) {
              setPayOpen(false);
              setToast("fees.record");
              router.refresh();
            }
          }}
          className="space-y-4"
        >
          {payError && <p className="rounded-pill bg-rose/25 px-4 py-2.5 text-sm font-medium text-cocoa">{t(payError)}</p>}
          <div>
            <label className="field-label" htmlFor="pay-student">{t("leave.student")} *</label>
            <select
              id="pay-student"
              name="student_id"
              required
              value={selectedStudentId}
              className="field"
              onChange={(e) => {
                setSelectedStudentId(e.target.value);
                const fp = periods.find((p) => p.student_id === e.target.value && p.status !== "paid");
                const sel = document.getElementById("pay-period") as HTMLSelectElement | null;
                if (sel && fp) sel.value = fp.id;
              }}
            >
              <option value="">—</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.full_name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="pay-period">{t("fees.period")} *</label>
            <select id="pay-period" name="fee_period_id" required className="field">
              <option value="">—</option>
              {periods
                .filter((p) => p.status !== "paid" && (!selectedStudentId || p.student_id === selectedStudentId))
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.student_name} · {p.label} ({inr(p.balance ?? p.amount)})
                  </option>
                ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label" htmlFor="pay-amount">{t("common.amount")} *</label>
              <input id="pay-amount" name="amount" type="number" min={1} step="0.01" required className="field" placeholder="2500" />
            </div>
            <div>
              <label className="field-label" htmlFor="pay-date">{t("common.date")} *</label>
              <input id="pay-date" name="paid_on" type="date" required defaultValue={todayISO()} max={todayISO()} className="field" />
            </div>
          </div>
          <div>
            <label className="field-label">{t("fees.method")} *</label>
            <div className="grid grid-cols-3 gap-2">
              {(["cash", "upi", "other"] as const).map((m) => (
                <label key={m} className="cursor-pointer">
                  <input type="radio" name="method" value={m} defaultChecked={m === "cash"} className="peer sr-only" />
                  <span className="block rounded-pill border-2 border-white/70 bg-white/50 px-3 py-2.5 text-center text-sm font-bold peer-checked:border-cocoa peer-checked:bg-cocoa peer-checked:text-almond-light">
                    {t(`fees.${m}`)}
                  </span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="field-label" htmlFor="pay-ref">{t("fees.reference")}</label>
            <input id="pay-ref" name="reference" className="field" placeholder="UPI123456789" />
          </div>
          <div>
            <label className="field-label" htmlFor="pay-notes">{t("common.notes")}</label>
            <input id="pay-notes" name="notes" className="field" />
          </div>
        </form>
      </Sheet>

      {/* Verify confirm */}
      <ConfirmDialog
        open={!!verifying}
        onClose={() => setVerifying(null)}
        onConfirm={() => verify(true)}
        title={t("fees.verify")}
        message={`${verifying?.student_name} · ${inr(verifying?.amount ?? 0)} — ${formatDate(verifying?.paid_on ?? "")}. ${t("fees.verified")}?`}
        confirmLabel={t("fees.verified")}
      />

      {/* Reject with mandatory reason */}
      <Sheet
        open={!!rejecting}
        onClose={() => setRejecting(null)}
        title={t("leave.reject")}
        footer={
          <>
            <button className="btn-ghost flex-1" onClick={() => setRejecting(null)}>{t("common.cancel")}</button>
            <button className="btn-primary flex-1" onClick={reject}>{t("leave.reject")}</button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-cocoa-soft">
            {rejecting?.student_name} · {inr(rejecting?.amount ?? 0)} — {formatDate(rejecting?.paid_on ?? "")}
          </p>
          <div>
            <label className="field-label" htmlFor="reject-reason">Rejection reason *</label>
            <textarea
              id="reject-reason"
              rows={3}
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className="field rounded-3xl"
              placeholder="e.g. Transaction reference does not match bank statement"
            />
          </div>
        </div>
      </Sheet>

      {/* Receipt (printable) */}
      {receipt && (
        <Sheet open={!!receipt} onClose={() => setReceipt(null)} title={t("fees.receipt")}>
          <div id="receipt" className="rounded-card bg-white p-6 text-cocoa">
            <div className="text-center">
              <p className="font-script text-3xl">The Girls</p>
              <p className="text-[0.62rem] font-bold uppercase tracking-[0.25em] text-cocoa-muted">Fee receipt</p>
            </div>
            <div className="mt-5 space-y-2 border-y border-dashed border-cocoa/25 py-4 text-sm">
              <Row label={t("leave.student")} value={receipt.student_name ?? ""} />
              <Row label={t("common.date")} value={formatDate(receipt.paid_on)} />
              <Row label={t("fees.method")} value={t(`fees.${receipt.method}`)} />
              {receipt.reference && <Row label={t("fees.reference")} value={receipt.reference} />}
              <Row label={t("common.amount")} value={inr(receipt.amount)} strong />
            </div>
            <p className="mt-4 text-center text-[0.65rem] text-cocoa-muted">
              Verified by teacher · {receipt.verified_at ? formatDate(receipt.verified_at.slice(0, 10)) : formatDate(receipt.paid_on)}
            </p>
          </div>
          <button className="btn-primary mt-4 w-full no-print" onClick={() => window.print()}>
            <Printer size={16} /> {t("common.print")}
          </button>
        </Sheet>
      )}

      {toast && <Toast message={t(toast)} onDone={() => setToast(null)} />}
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-cocoa-muted">{label}</span>
      <span className={strong ? "font-display text-lg font-semibold" : "font-medium"}>{value}</span>
    </div>
  );
}
