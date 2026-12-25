"use client";

import { useFormAction } from "@/lib/hooks/use-form-action";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/providers/i18n-provider";
import { Avatar, Badge, EmptyState, SectionHeader } from "@/components/ui/primitives";
import { Sheet, Toast } from "@/components/ui/sheet";
import { reportPaymentAction } from "@/lib/actions/parent";
import { cn, formatDate, inr, todayISO } from "@/lib/utils";
import type { FeePeriod, Payment, Student } from "@/lib/types";
import { BadgeCheck, Coins, FileUp, Receipt, Upload } from "lucide-react";

export function ParentFeesClient({
  data,
}: {
  data: { child: Student; summary: { periods: FeePeriod[]; payments: Payment[]; total: number; paid: number; balance: number }; allPayments: Payment[] }[];
}) {
  const t = useT();
  const router = useRouter();
  const [active, setActive] = useState(data[0]?.child.id ?? "");
  const [reportOpen, setReportOpen] = useState(false);
  const [selectedPeriodId, setSelectedPeriodId] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const { submit, error, pending } = useFormAction(reportPaymentAction);

  if (!data.length) {
    return <EmptyState title={t("parent.fees")} body={t("fees.empty")} icon={<Receipt size={34} />} />;
  }

  const current = data.find((d) => d.child.id === active) ?? data[0];
  const { child, summary, allPayments } = current;
  const openPeriods = summary.periods.filter((p) => p.status !== "paid");

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader title={t("parent.fees")} eyebrow={child.full_name} />

      {/* Child selector */}
      {data.length > 1 && (
        <div className="flex gap-2.5">
          {data.map(({ child: c }) => (
            <button
              key={c.id}
              onClick={() => setActive(c.id)}
              className={cn(
                "flex items-center gap-2 rounded-pill border-2 py-1.5 pl-1.5 pr-4 transition-all",
                c.id === active ? "border-cocoa bg-cocoa text-almond-light" : "border-white/70 bg-white/60 text-cocoa"
              )}
            >
              <Avatar name={c.full_name} size="sm" />
              <span className="text-sm font-semibold">{c.full_name.split(" ")[0]}</span>
            </button>
          ))}
        </div>
      )}

      {/* Balance hero */}
      <section className="surface-cocoa relative overflow-hidden p-5 sm:p-6">
        <div className="quarter-circle -right-12 -top-12 size-40 bg-rose/90" aria-hidden />
        <div className="relative">
          <p className="text-[0.66rem] font-bold uppercase tracking-[0.2em] text-almond/60">{t("common.balance")}</p>
          <p className="mt-1 font-display text-4xl font-semibold text-almond-light">{inr(summary.balance)}</p>
          <div className="mt-3 flex gap-5 text-sm text-almond/80">
            <span>{t("common.total")}: <b className="text-almond-light">{inr(summary.total)}</b></span>
            <span>{t("common.paid")}: <b className="text-almond-light">{inr(summary.paid)}</b></span>
          </div>
        </div>
      </section>

      <p className="rounded-2xl bg-blush/60 px-4 py-3 text-xs leading-relaxed text-cocoa">
        {t("fees.parentNote")}
      </p>

      <button className="btn-primary w-full" onClick={() => setReportOpen(true)}>
        <Coins size={17} /> {t("fees.reportPayment")}
      </button>

      {/* Periods */}
      <section>
        <SectionHeader title={t("fees.period")} />
        {summary.periods.length === 0 ? (
          <EmptyState title={t("fees.empty")} body={t("fees.emptyBody")} icon={<Coins size={30} />} />
        ) : (
          <ul className="space-y-2.5">
            {summary.periods.map((fp) => (
              <li key={fp.id} className="surface-card flex items-center justify-between gap-3 px-4 py-3.5">
                <div>
                  <p className="text-sm font-semibold text-cocoa">{fp.label}</p>
                  <p className="text-xs text-cocoa-muted">{t("fees.dueDate")} {formatDate(fp.due_date)}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-cocoa">{inr(fp.amount - fp.discount)}</p>
                  <Badge tone={fp.status === "paid" ? "success" : fp.status === "overdue" ? "rose" : "warning"}>
                    {t(`fees.${fp.status}Status`)}
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Payment history */}
      <section>
        <SectionHeader title={t("fees.history")} />
        {allPayments.length === 0 ? (
          <p className="surface-card px-4 py-5 text-sm text-cocoa-muted">{t("common.emptyTitle")}</p>
        ) : (
          <ul className="space-y-2.5">
            {allPayments.map((p) => (
              <li key={p.id} className="surface-card flex items-center gap-3 px-4 py-3.5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-blush text-cocoa">
                  <Receipt size={16} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-cocoa">{inr(p.amount)}</p>
                  <p className="text-xs text-cocoa-muted">{formatDate(p.paid_on)} · {t(`fees.${p.method}`)}</p>
                  {p.verification === "rejected" && p.notes && (
                    <p className="mt-1 text-xs font-medium text-rose-deep">Reason: {p.notes}</p>
                  )}
                </div>
                <Badge tone={p.verification === "verified" ? "success" : p.verification === "rejected" ? "rose" : "warning"}>
                  {p.verification === "verified" ? <><BadgeCheck size={11} /> {t("fees.verified")}</> : p.verification === "rejected" ? t("fees.rejected") : t("fees.pendingVerify")}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Report payment sheet */}
      <Sheet
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title={t("fees.reportPayment")}
        footer={
          <>
            <button className="btn-ghost flex-1" onClick={() => setReportOpen(false)}>{t("common.cancel")}</button>
            <button type="submit" form="report-pay" className="btn-primary flex-1" disabled={pending}>
              {pending ? t("common.saving") : t("common.submit")}
            </button>
          </>
        }
      >
        <form
          id="report-pay"
          action={async (fd) => {
            fd.set("student_id", child.id);
            if (selectedPeriodId) fd.set("fee_period_id", selectedPeriodId);
            if (proof) {
              fd.set("proof", proof);
              fd.set("proof_name", proof.name);
            }
            const res = await submit(fd);
            if (res.ok) {
              setReportOpen(false);
              setProof(null);
              setSelectedPeriodId("");
              setAmountInput("");
              setToast(res.message ?? "fees.parentNote");
              router.refresh();
            }
          }}
          className="space-y-4"
        >
          {error && <p className="rounded-pill bg-rose/25 px-4 py-2.5 text-sm font-medium text-cocoa">{t(error)}</p>}

          <div className="rounded-2xl bg-white/60 px-4 py-3 text-xs text-cocoa-soft">{t("fees.parentNote")}</div>

          {data.length > 1 && (
            <div>
              <label className="field-label">{t("leave.student")}</label>
              <select
                className="field"
                value={active}
                onChange={(e) => {
                  setActive(e.target.value);
                  setSelectedPeriodId("");
                  setAmountInput("");
                }}
              >
                {data.map(({ child: c }) => (
                  <option key={c.id} value={c.id}>{c.full_name}</option>
                ))}
              </select>
              <input type="hidden" name="student_id" value={active} />
            </div>
          )}

          {openPeriods.length > 0 && (
            <div>
              <label className="field-label" htmlFor="rp-period">{t("fees.period")} *</label>
              <select
                id="rp-period"
                name="fee_period_id"
                required
                className="field"
                value={selectedPeriodId}
                onChange={(e) => {
                  const pid = e.target.value;
                  setSelectedPeriodId(pid);
                  const fp = openPeriods.find((x) => x.id === pid);
                  if (fp) {
                    const bal = fp.balance ?? Math.max(0, fp.amount - fp.discount - (fp.paid_amount ?? 0));
                    setAmountInput(String(bal));
                  }
                }}
              >
                <option value="">Select fee period</option>
                {openPeriods.map((fp) => {
                  const bal = fp.balance ?? Math.max(0, fp.amount - fp.discount - (fp.paid_amount ?? 0));
                  return (
                    <option key={fp.id} value={fp.id}>
                      {fp.label} · {inr(bal)} due
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label" htmlFor="rp-amount">{t("common.amount")} *</label>
              <input
                id="rp-amount"
                name="amount"
                type="number"
                min={1}
                step="0.01"
                required
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="field"
                placeholder="2500"
              />
            </div>
            <div>
              <label className="field-label" htmlFor="rp-date">{t("common.date")} *</label>
              <input id="rp-date" name="paid_on" type="date" required defaultValue={todayISO()} max={todayISO()} className="field" />
            </div>
          </div>

          <div>
            <label className="field-label">{t("fees.method")} *</label>
            <div className="grid grid-cols-3 gap-2">
              {(["cash", "upi", "other"] as const).map((m) => (
                <label key={m} className="cursor-pointer">
                  <input type="radio" name="method" value={m} defaultChecked={m === "upi"} className="peer sr-only" />
                  <span className="block rounded-pill border-2 border-white/70 bg-white/50 px-3 py-2.5 text-center text-sm font-bold peer-checked:border-cocoa peer-checked:bg-cocoa peer-checked:text-almond-light">
                    {t(`fees.${m}`)}
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="field-label" htmlFor="rp-ref">{t("fees.reference")}</label>
            <input id="rp-ref" name="reference" className="field" placeholder="UPI123456789" />
          </div>

          <div>
            <span className="field-label">{t("fees.proof")} *</span>
            <label className="flex cursor-pointer flex-col gap-1 rounded-card border-2 border-dashed border-cocoa/25 bg-white/50 px-4 py-4 transition hover:border-rose">
              <div className="flex items-center gap-3">
                <FileUp size={22} className="text-cocoa-soft" />
                <span className="text-sm text-cocoa">
                  {proof ? proof.name : "Attach payment screenshot or PDF"}
                </span>
              </div>
              <span className="text-[0.68rem] text-cocoa-muted">JPG · PNG · WebP · PDF · max 10 MB</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="sr-only"
                onChange={(e) => setProof(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>
        </form>
      </Sheet>

      {toast && <Toast message={t(toast)} onDone={() => setToast(null)} />}
    </div>
  );
}
