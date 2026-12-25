"use client";

import { useFormAction } from "@/lib/hooks/use-form-action";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useT } from "@/components/providers/i18n-provider";
import { Avatar, Badge, EmptyState, SectionHeader } from "@/components/ui/primitives";
import { Sheet, Toast } from "@/components/ui/sheet";
import { inviteParentAction } from "@/lib/actions/teacher";
import { cn } from "@/lib/utils";
import type { ParentProfile, Student } from "@/lib/types";
import { Copy, HandHeart, Link2, Phone, Plus, Smartphone } from "lucide-react";

export function ParentsClient({ parents, students }: { parents: ParentProfile[]; students: Student[] }) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const { submit, error, pending } = useFormAction(inviteParentAction);


  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setToast("common.copied");
    } catch {
      setToast("common.copy");
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title={t("parents.title")}
        eyebrow={`${parents.length} accounts`}
        action={
          <button className="btn-primary text-sm" onClick={() => { setInviteUrl(null); setOpen(true); }}>
            <Plus size={17} /> {t("parents.add")}
          </button>
        }
      />

      {parents.length === 0 ? (
        <EmptyState title={t("parents.empty")} body={t("parents.emptyBody")} icon={<HandHeart size={34} />} action={<button className="btn-primary" onClick={() => setOpen(true)}><Plus size={17} /> {t("parents.add")}</button>} />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {parents.map((p) => (
            <li key={p.id} className="surface-card p-4 sm:p-5">
              <div className="flex items-center gap-3">
                <Avatar name={p.full_name} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-cocoa">{p.full_name}</p>
                  <p className="flex items-center gap-1 truncate text-xs text-cocoa-muted">
                    <Phone size={12} /> {p.phone ?? "—"}
                  </p>
                </div>
                <Badge tone="rose">{p.children.length} {t("parents.children").toLowerCase()}</Badge>
              </div>
              <ul className="mt-3 space-y-2">
                {p.children.map((c) => (
                  <li key={c.id} className="flex items-center gap-2.5 rounded-2xl bg-white/60 px-3.5 py-2.5">
                    <span className="flex size-8 items-center justify-center rounded-full bg-blush text-[0.62rem] font-bold text-cocoa">
                      {c.standard ?? "–"}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-cocoa">{c.full_name}</span>
                    <Badge tone="almond">{c.status === "active" ? t("students.active") : t("students.archived")}</Badge>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={inviteUrl ? t("parents.invite") : t("parents.add")}
        footer={
          inviteUrl ? (
            <button className="btn-primary flex-1" onClick={() => setOpen(false)}>
              {t("common.close")}
            </button>
          ) : (
            <>
              <button className="btn-ghost flex-1" onClick={() => setOpen(false)}>{t("common.cancel")}</button>
              <button type="submit" form="invite-form" className="btn-primary flex-1" disabled={pending}>
                {pending ? t("common.saving") : t("parents.invite")}
              </button>
            </>
          )
        }
      >
        {inviteUrl ? (
          <div className="space-y-4 text-center">
            <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-blush text-cocoa">
              <Link2 size={26} />
            </span>
            <p className="text-sm text-cocoa-soft">{t("parents.inviteSent")}</p>
            <div className="rounded-2xl bg-white/70 px-4 py-3 text-left text-xs break-all text-cocoa">{inviteUrl}</div>
            <div className="grid grid-cols-2 gap-2.5">
              <button className="btn-ghost" onClick={() => copy(inviteUrl)}>
                <Copy size={15} /> {t("common.copy")}
              </button>
              <a
                className="btn-primary"
                href={`sms:?&body=${encodeURIComponent(`Join The Girls tuition parent portal: ${inviteUrl}`)}`}
              >
                <Smartphone size={15} /> SMS
              </a>
            </div>
          </div>
        ) : (
          <form
            id="invite-form"
            action={async (fd) => {
              fd.set("student_ids", selected.join(","));
              const res = await submit(fd);
              if (res.ok) {
                const url = (res as { invite_url?: string }).invite_url;
                if (url) setInviteUrl(url);
                setToast("parents.inviteSent");
                router.refresh();
              }
            }}
            className="space-y-4"
          >
            {error && <p className="rounded-pill bg-rose/25 px-4 py-2.5 text-sm font-medium text-cocoa">{t(error)}</p>}
            <div>
              <label className="field-label" htmlFor="p-name">{t("parents.name")} *</label>
              <input id="p-name" name="full_name" required className="field" placeholder="Lakshmi Ramesh" />
            </div>
            <div>
              <label className="field-label" htmlFor="p-email">{t("parents.email")} *</label>
              <input id="p-email" name="email" type="email" required className="field" placeholder="parent@example.com" />
            </div>
            <div>
              <label className="field-label" htmlFor="p-phone">{t("common.phone")}</label>
              <input id="p-phone" name="phone" type="tel" className="field" placeholder="98400 00000" />
            </div>
            <div>
              <label className="field-label">{t("parents.children")} *</label>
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
              {selected.length > 0 && (
                <p className={cn("mt-2 text-xs font-semibold text-rose-deep")}>
                  {selected.length} {t("parents.children").toLowerCase()} selected — one parent, many children.
                </p>
              )}
            </div>
          </form>
        )}
      </Sheet>

      {toast && <Toast message={t(toast)} onDone={() => setToast(null)} />}
    </div>
  );
}
