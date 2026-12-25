"use client";

import { useT } from "@/components/providers/i18n-provider";
import { Badge, EmptyState, SectionHeader } from "@/components/ui/primitives";
import { Toast } from "@/components/ui/sheet";
import { formatDate, whatsappLink } from "@/lib/utils";
import type { Announcement, AnnouncementKind } from "@/lib/types";
import { Megaphone, Send } from "lucide-react";
import { useState } from "react";

const kindTone = (k: AnnouncementKind) =>
  k === "fee_reminder" ? "warning" : k === "holiday" || k === "exam" ? "rose" : k === "cancellation" ? "cocoa" : "blush";

export function ParentNoticesClient({ announcements }: { announcements: Announcement[] }) {
  const t = useT();
  const [toast, setToast] = useState<string | null>(null);
  const wa = process.env.NEXT_PUBLIC_TEACHER_WHATSAPP;

  const share = async (a: Announcement) => {
    const text = `${a.title}\n\n${a.body}`;
    try {
      await navigator.clipboard.writeText(text);
      setToast("common.copied");
    } catch {
      setToast("common.copy");
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader title={t("parent.notices")} eyebrow={`${announcements.length} from teacher`} />

      {announcements.length === 0 ? (
        <EmptyState title={t("ann.empty")} body={t("ann.emptyBody")} icon={<Megaphone size={32} />} />
      ) : (
        <ul className="space-y-3">
          {announcements.map((a) => (
            <li key={a.id} className="surface-card relative overflow-hidden p-4 sm:p-5">
              {a.kind === "holiday" && <div className="quarter-circle -right-8 -top-8 size-24 bg-blush/70" aria-hidden />}
              <div className="relative">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={kindTone(a.kind)}>{t(`ann.${a.kind}`)}</Badge>
                  <time className="text-[0.66rem] font-semibold uppercase tracking-wider text-cocoa-muted">
                    {formatDate(a.created_at.slice(0, 10))}
                  </time>
                </div>
                <h2 className="mt-2.5 font-display text-xl font-semibold text-cocoa">{a.title}</h2>
                <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-cocoa-soft">{a.body}</p>
                <div className="mt-3.5 flex gap-2">
                  <button className="btn-ghost text-xs" onClick={() => share(a)}>{t("common.copy")}</button>
                  {wa && (
                    <a
                      className="btn-primary text-xs"
                      href={whatsappLink(wa, `${a.title}\n\n${a.body}`)!}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Send size={13} /> WhatsApp
                    </a>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {toast && <Toast message={t(toast)} onDone={() => setToast(null)} />}
    </div>
  );
}
