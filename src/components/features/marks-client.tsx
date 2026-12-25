"use client";

import { useFormAction } from "@/lib/hooks/use-form-action";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/providers/i18n-provider";
import { Badge, SectionHeader } from "@/components/ui/primitives";
import { Toast } from "@/components/ui/sheet";
import { saveMarksAction } from "@/lib/actions/teacher";
import { cn, formatDate } from "@/lib/utils";
import type { Student, Test, TestResult } from "@/lib/types";
import { ArrowLeft, Save } from "lucide-react";

export function MarksClient({
  test,
  results,
  members,
}: {
  test: Test;
  results: TestResult[];
  members: Student[];
}) {
  const t = useT();
  const router = useRouter();
  const [toast, setToast] = useState<string | null>(null);
  const { submit, error, pending } = useFormAction(saveMarksAction.bind(null, test.id));

  const marksBy = new Map(results.map((r) => [r.student_id, r.marks]));
  const [local, setLocal] = useState<Map<string, string>>(() => {
    const m = new Map<string, string>();
    for (const r of results) m.set(r.student_id, r.marks === null ? "" : String(r.marks));
    return m;
  });

  const entered = [...local.values()].filter((v) => v !== "").length;
  const avg =
    entered > 0
      ? Math.round(
          ([...local.values()].filter((v) => v !== "").reduce((a, b) => a + Number(b), 0) / entered / test.max_marks) * 100
        )
      : null;

  return (
    <div className="space-y-5 animate-fade-in">
      <button onClick={() => router.back()} className="inline-flex items-center gap-1.5 text-sm font-semibold text-cocoa-soft hover:text-cocoa">
        <ArrowLeft size={16} /> {t("tests.title")}
      </button>

      <section className="surface-cocoa relative overflow-hidden p-5 sm:p-6">
        <div className="quarter-circle -right-12 -top-12 size-40 bg-blush/70" aria-hidden />
        <div className="relative">
          <div className="flex flex-wrap gap-1.5">
            <span className="chip bg-almond/20 text-almond-light">{test.subject}</span>
            {test.chapter && <span className="chip bg-almond/20 text-almond-light">{test.chapter}</span>}
            <span className="chip bg-rose text-cocoa">{formatDate(test.test_date)}</span>
          </div>
          <h1 className="mt-3 font-display text-2xl font-semibold text-almond-light">{test.name}</h1>
          <p className="mt-1 text-sm text-almond/75">{test.class_name ?? t("common.all")}</p>
          <div className="mt-4 flex gap-5 text-sm">
            <span className="text-almond/70">{t("tests.maxMarks")}: <b className="text-almond-light">{test.max_marks}</b></span>
            <span className="text-almond/70">{t("tests.percentage")}: <b className="text-almond-light">{avg !== null ? `${avg}%` : "—"}</b></span>
            <span className="text-almond/70">{entered}/{members.length} entered</span>
          </div>
        </div>
      </section>

      <SectionHeader title={t("tests.enterMarks")} eyebrow={t("tests.rankingsOff")} />

      {members.length === 0 ? (
        <p className="surface-card px-4 py-5 text-sm text-cocoa-muted">
          This test is not linked to a group — assign a group to enter marks student by student.
        </p>
      ) : (
        <form
          action={async (fd) => {
            const res = await submit(fd);
            if (res.ok) setToast("common.save");
          }}
        >
          {error && <p className="mb-3 rounded-pill bg-rose/25 px-4 py-2.5 text-sm font-medium text-cocoa">{t(error)}</p>}
          <ul className="space-y-3">
            {members.map((m) => {
              const value = local.get(m.id) ?? "";
              const num = value === "" ? null : Number(value);
              const pct = num !== null && !Number.isNaN(num) ? Math.round((num / test.max_marks) * 100) : null;
              return (
                <li key={m.id} className="surface-card flex items-center gap-3 p-3.5 sm:p-4">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-cocoa">{m.full_name}</p>
                    <p className="text-xs text-cocoa-muted">{m.standard ? `Std ${m.standard}` : ""}</p>
                  </div>
                  {pct !== null && (
                    <Badge tone={pct >= 75 ? "success" : pct >= 40 ? "warning" : "rose"}>{pct}%</Badge>
                  )}
                  <input
                    type="number"
                    name={`marks:${m.id}`}
                    min={0}
                    max={test.max_marks}
                    step={0.5}
                    value={value}
                    onChange={(e) => {
                      const next = new Map(local);
                      next.set(m.id, e.target.value);
                      setLocal(next);
                    }}
                    placeholder="—"
                    aria-label={`${t("tests.marks")} — ${m.full_name}`}
                    className={cn("field w-24 text-center font-semibold", Number(value) > test.max_marks && "border-rose-deep")}
                  />
                  <span className="w-10 text-right text-xs text-cocoa-muted">/{test.max_marks}</span>
                  {marksBy.has(m.id) && <span className="size-2 rounded-full bg-rose" title="saved" aria-hidden />}
                </li>
              );
            })}
          </ul>
          <button className="btn-primary mt-4 w-full" disabled={pending}>
            {pending ? t("common.saving") : <><Save size={17} /> {t("common.save")}</>}
          </button>
        </form>
      )}

      {toast && <Toast message={t(toast)} onDone={() => setToast(null)} />}
    </div>
  );
}
