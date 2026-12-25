"use client";

import { cn } from "@/lib/utils";
import { X } from "lucide-react";
import { useEffect, type ReactNode } from "react";

/**
 * Bottom-sheet modal — the stacked-panel pattern from the wireframes
 * (grabber handle, rounded top corners, slide-up).
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button className="absolute inset-0 bg-cocoa/45 backdrop-blur-[2px] animate-fade-in" aria-label="Close" onClick={onClose} />
      <div
        className={cn(
          "relative z-10 max-h-[88vh] w-full sm:max-w-lg overflow-y-auto rounded-t-sheet sm:rounded-sheet",
          "bg-almond-light shadow-lift animate-sheet-up",
          className
        )}
      >
        <div className="sticky top-0 z-10 bg-almond-light/95 backdrop-blur px-5 pt-3 pb-3 rounded-t-sheet border-b border-white/50">
          <div className="grabber mb-3" />
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg sm:text-xl font-semibold text-cocoa">{title}</h2>
            <button onClick={onClose} className="btn-icon bg-white/70 text-cocoa hover:bg-white" aria-label="Close">
              <X size={18} />
            </button>
          </div>
        </div>
        <div className="px-5 py-4 space-y-4">{children}</div>
        {footer && <div className="sticky bottom-0 border-t border-white/50 bg-almond-light/95 backdrop-blur px-5 py-4 safe-bottom flex gap-3">{footer}</div>}
      </div>
    </div>
  );
}

/** Confirmation dialog. */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "Confirm",
  destructive,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <button className="btn-ghost flex-1" onClick={onClose}>
            Cancel
          </button>
          <button className={cn(destructive ? "btn-danger flex-1" : "btn-primary flex-1")} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm text-cocoa-soft leading-relaxed">{message}</p>
    </Sheet>
  );
}

/** Toast — lightweight, auto-dismiss. */
export function Toast({ message, onDone }: { message: string; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 2600);
    return () => clearTimeout(t);
  }, [onDone]);
  return (
    <div className="fixed bottom-24 left-1/2 z-[60] -translate-x-1/2 animate-pop-in" role="status">
      <div className="rounded-pill bg-cocoa px-5 py-3 text-sm font-medium text-almond-light shadow-lift">{message}</div>
    </div>
  );
}
