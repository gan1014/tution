"use client";

import { useState } from "react";
import { useI18n, useT } from "@/components/providers/i18n-provider";
import { SectionHeader, Badge } from "@/components/ui/primitives";
import { Toast } from "@/components/ui/sheet";
import { formatDate, whatsappLink } from "@/lib/utils";
import { Copy, MessageCircle, Send } from "lucide-react";

const quickMessages = [
  { key: "hello", en: "Hello Teacher, good morning!", ta: "வணக்கம் ஆசிரியரே, காலை வணக்கம்!" },
  { key: "homework", en: "Teacher, could you please explain today's homework once more?", ta: "ஆசிரியரே, இன்றைய வீட்டுப்பாடத்தை மீண்டும் ஒருமுறை விளக்க முடியுமா?" },
  { key: "fee", en: "Teacher, I have paid the tuition fee. Please check and confirm.", ta: "ஆசிரியரே, நான் டியூஷன் கட்டணம் செலுத்தியுள்ளேன். சரிபார்த்து உறுதிப்படுத்தவும்." },
  { key: "leave", en: "Teacher, my child will be on leave tomorrow. Kindly note.", ta: "ஆசிரியரே, நாளை என் குழந்தை விடுப்பில் இருப்பார். தயவுசெய்து குறித்துக்கொள்ளவும்." },
];

export function MessagesClient({ userName }: { userName: string }) {
  const t = useT();
  const { locale } = useI18n();
  const [custom, setCustom] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const number = process.env.NEXT_PUBLIC_TEACHER_WHATSAPP;

  const link = (msg: string) => (number ? whatsappLink(number, msg) : null);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setToast("common.copied");
    } catch {
      setToast("common.copy");
    }
  };

  if (!number) {
    return (
      <div className="space-y-5 animate-fade-in">
        <SectionHeader title={t("parent.contactTeacher")} />
        <div className="surface-card p-5 text-sm text-cocoa-soft">
          WhatsApp contact is not configured yet. The teacher can set the contact number in{" "}
          <b>Settings → WhatsApp number</b> (environment variable <code>NEXT_PUBLIC_TEACHER_WHATSAPP</code>). Until then you can still
          reach out through announcements.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader title={t("parent.contactTeacher")} eyebrow={`From ${userName}`} />

      <div className="surface-cocoa relative overflow-hidden p-5">
        <div className="quarter-circle -right-10 -top-10 size-32 bg-rose/85" aria-hidden />
        <div className="relative flex items-center gap-4">
          <span className="flex size-14 items-center justify-center rounded-full bg-almond/20 text-almond-light">
            <MessageCircle size={26} />
          </span>
          <div>
            <p className="font-display text-lg font-semibold text-almond-light">WhatsApp the teacher</p>
            <p className="text-xs text-almond/70">Opens WhatsApp with your message ready to send.</p>
          </div>
        </div>
      </div>

      {/* Quick templates */}
      <ul className="space-y-3">
        {quickMessages.map((qm) => {
          const text = qm[locale];
          const href = link(text);
          return (
            <li key={qm.key} className="surface-card p-4">
              <p className="text-sm leading-relaxed text-cocoa">“{text}”</p>
              <div className="mt-3 flex gap-2">
                <button className="btn-ghost flex-1 text-xs" onClick={() => copy(text)}>
                  <Copy size={13} /> {t("common.copy")}
                </button>
                {href && (
                  <a href={href} target="_blank" rel="noopener noreferrer" className="btn-primary flex-1 text-xs">
                    <Send size={13} /> WhatsApp
                  </a>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {/* Custom message */}
      <div className="surface-card p-4">
        <label className="field-label" htmlFor="custom-msg">{t("common.message")}</label>
        <textarea
          id="custom-msg"
          rows={4}
          className="field rounded-3xl"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          placeholder="Type your own message…"
        />
        <div className="mt-3 flex gap-2">
          <button className="btn-ghost flex-1 text-xs" onClick={() => copy(custom)} disabled={!custom.trim()}>
            <Copy size={13} /> {t("common.copy")}
          </button>
          {custom.trim() && link(custom) && (
            <a href={link(custom)!} target="_blank" rel="noopener noreferrer" className="btn-primary flex-1 text-xs">
              <Send size={13} /> WhatsApp
            </a>
          )}
        </div>
      </div>

      <p className="text-center text-[0.68rem] text-cocoa-muted">
        <Badge tone="almond">Phase 1</Badge> click-to-WhatsApp · official Business API can be added later.
      </p>

      {toast && <Toast message={t(toast)} onDone={() => setToast(null)} />}
    </div>
  );
}
