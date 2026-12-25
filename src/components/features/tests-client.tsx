"use client";

import { useFormAction } from "@/lib/hooks/use-form-action";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/providers/i18n-provider";
import { Badge, EmptyState, SectionHeader } from "@/components/ui/primitives";
import { Sheet, Toast } from "@/components/ui/sheet";
import { createTestAction } from "@/lib/actions/teacher";
import { todayISO } from "@/lib/utils";
import type { ClassGroup, Test } from "@/lib/types";
import { GraduationCap, Plus } from "lucide-react";

export function TestsClient({ tests, classes }: { tests: Test[]; classes: ClassGroup[] }) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const { submit, error, pending } = useFormAction(createTestAction);

  const today = todayISO();
  const upcoming = tests.filter((x) => x.test_date >= today);
  const past = tests.filter((x) => x.test_date < today);

  const renderList = (list: Test[]) => (
    <ul className="grid gap-3 lg:grid-cols-2">
      {list.map((x) => (
        <li key={x.id}>
          <Link href={`/teacher/tests/${x.id}`} className="surface-card block p-4 transition-all hover:-translate-y-0.5 hover:shadow-lift">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap gap-1.5">
                  <Badge tone="rose">{x.subject}</Badge>
                  {x.chapter && <Badge tone="almond">{x.chapter}</Badge>}
                </div>
                <p className="mt-2 truncate font-semibold text-cocoa">{x.name}</p>
                <p className="mt-0.5 text-xs text-cocoa-muted">{x.class_name ?? t("common.all")}</p>
              </div>
              <div className="shrink-0 text-right">
                <Badge tone="blush">{x.test_date}</Badge>
                <p className="mt-1.5 font-display text-xl font-semibold text-cocoa">
                  <span className="text-xs font-sans font-normal text-cocoa-muted">{t("tests.maxMarks")} </span>
                  {x.max_marks}
                </p>
              </div>
            </div>
            <p className="mt-3 border-t border-white/55 pt-2.5 text-xs font-bold uppercase tracking-wider text-cocoa-soft">
              → {t("tests.enterMarks")}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title={t("tests.title")}
        eyebrow={`${tests.length} total · ${t("tests.rankingsOff")}`}
        action={
          <button className="btn-primary text-sm" onClick={() => setOpen(true)}>
            <Plus size={17} /> {t("tests.create")}
          </button>
        }
      />

      {tests.length === 0 ? (
        <EmptyState title={t("tests.empty")} body={t("tests.emptyBody")} icon={<GraduationCap size={34} />} action={<button className="btn-primary" onClick={() => setOpen(true)}><Plus size={17} /> {t("tests.create")}</button>} />
      ) : (
        <>
          {upcoming.length > 0 && (
            <section>
              <SectionHeader title={t("dash.upcomingTests")} />
              {renderList(upcoming)}
            </section>
          )}
          {past.length > 0 && (
            <section>
              <SectionHeader title={t("tests.results")} />
              {renderList(past)}
            </section>
          )}
        </>
      )}

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={t("tests.create")}
        footer={
          <>
            <button className="btn-ghost flex-1" onClick={() => setOpen(false)}>{t("common.cancel")}</button>
            <button type="submit" form="test-form" className="btn-primary flex-1" disabled={pending}>
              {pending ? t("common.saving") : t("common.save")}
            </button>
          </>
        }
      >
        <form
          id="test-form"
          action={async (fd) => {
            const res = await submit(fd);
            if (res.ok) {
              setOpen(false);
              setToast("tests.create");
              router.refresh();
            }
          }}
          className="space-y-4"
        >
          {error && <p className="rounded-pill bg-rose/25 px-4 py-2.5 text-sm font-medium text-cocoa">{t(error)}</p>}
          <div>
            <label className="field-label" htmlFor="t-name">{t("common.name")} *</label>
            <input id="t-name" name="name" required className="field" placeholder="Trigonometry Unit Test" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label" htmlFor="t-subject">{t("common.subject")} *</label>
              <input id="t-subject" name="subject" required className="field" />
            </div>
            <div>
              <label className="field-label" htmlFor="t-max">{t("tests.maxMarks")} *</label>
              <input id="t-max" name="max_marks" type="number" min={1} required defaultValue={25} className="field" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label" htmlFor="t-date">{t("common.date")} *</label>
              <input id="t-date" name="test_date" type="date" required defaultValue={today} className="field" />
            </div>
            <div>
              <label className="field-label" htmlFor="t-class">{t("nav.groups")}</label>
              <select id="t-class" name="class_id" className="field">
                <option value="">{t("common.all")}</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="field-label" htmlFor="t-chapter">{t("lessons.chapter")}</label>
            <input id="t-chapter" name="chapter" className="field" />
          </div>
        </form>
      </Sheet>

      {toast && <Toast message={t(toast)} onDone={() => setToast(null)} />}
    </div>
  );
}
