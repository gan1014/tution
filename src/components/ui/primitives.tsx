"use client";

import { cn } from "@/lib/utils";
import { initials } from "@/lib/utils";
import type { ReactNode } from "react";

/** Rounded avatar circle — wireframe pattern. */
export function Avatar({ name, className, size = "md" }: { name: string; className?: string; size?: "sm" | "md" | "lg" }) {
  const sizes = { sm: "size-9 text-xs", md: "size-12 text-sm", lg: "size-20 text-xl" };
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full bg-rose/30 border-2 border-white/70 text-cocoa font-semibold shrink-0",
        sizes[size],
        className
      )}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

/** Pill badge for statuses. */
export function Badge({ children, tone = "almond", className }: { children: ReactNode; tone?: "rose" | "cocoa" | "blush" | "almond" | "success" | "warning" | "muted"; className?: string }) {
  const tones = {
    rose: "chip-rose",
    cocoa: "chip-cocoa",
    blush: "chip-blush",
    almond: "chip-almond",
    success: "bg-[#D9EAD3] text-cocoa border border-[#B7D4AE]",
    warning: "bg-[#FCE8CD] text-cocoa border border-[#F3D3A3]",
    muted: "bg-white/60 text-cocoa-soft border border-white/70",
  };
  return <span className={cn("chip", tones[tone], className)}>{children}</span>;
}

/** Big stat tile from the dashboard wireframe. */
export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "almond",
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: ReactNode;
  tone?: "almond" | "blush" | "cocoa" | "rose";
  className?: string;
}) {
  const tones = {
    almond: "surface-card",
    blush: "surface-blush",
    cocoa: "surface-cocoa",
    rose: "bg-rose/85 text-cocoa rounded-card shadow-card border border-white/50",
  };
  return (
    <div className={cn("relative overflow-hidden p-4 sm:p-5", tones[tone], className)}>
      {icon && (
        <span className={cn("mb-3 inline-flex size-10 items-center justify-center rounded-full", tone === "cocoa" ? "bg-almond/15 text-almond-light" : "bg-white/70 text-cocoa")}>
          {icon}
        </span>
      )}
      <p className={cn("text-[0.66rem] font-bold uppercase tracking-[0.18em]", tone === "cocoa" ? "text-almond/70" : "text-cocoa-muted")}>{label}</p>
      <p className={cn("mt-1 font-display text-3xl sm:text-4xl font-semibold leading-none", tone === "cocoa" ? "text-almond-light" : "text-cocoa")}>{value}</p>
      {hint && <p className={cn("mt-1.5 text-xs", tone === "cocoa" ? "text-almond/70" : "text-cocoa-muted")}>{hint}</p>}
    </div>
  );
}

/** Card container. */
export function Card({ children, className, as: As = "div" }: { children: ReactNode; className?: string; as?: "div" | "section" | "article" }) {
  return <As className={cn("surface-card p-4 sm:p-5", className)}>{children}</As>;
}

/** Section header with optional action — pill label style. */
export function SectionHeader({ title, action, eyebrow }: { title: string; action?: ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div>
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h2 className="section-title">{title}</h2>
      </div>
      {action}
    </div>
  );
}

/** Empty state — soft illustration circle + copy (wireframe image placeholder pattern). */
export function EmptyState({ title, body, action, icon }: { title: string; body?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="surface-card flex flex-col items-center px-6 py-10 text-center animate-fade-in">
      <div className="mb-4 flex size-20 items-center justify-center rounded-full bg-blush/70 text-cocoa">
        {icon ?? (
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <rect x="3" y="3" width="18" height="18" rx="5" />
            <circle cx="9" cy="9" r="1.8" fill="currentColor" stroke="none" />
            <path d="m4 18 4.5-5.2a2 2 0 0 1 2.9-.1L16 16" />
            <path d="M14.5 14.2 16 12.8a2 2 0 0 1 2.9.1L21 15.5" />
          </svg>
        )}
      </div>
      <h3 className="font-display text-lg font-semibold text-cocoa">{title}</h3>
      {body && <p className="mt-1.5 max-w-xs text-sm text-cocoa-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Skeleton loaders matching card shapes. */
export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div className={cn("surface-card p-5", className)}>
      <div className="skeleton h-4 w-24" />
      <div className="skeleton mt-3 h-8 w-32" />
      <div className="skeleton mt-3 h-3 w-40" />
    </div>
  );
}

/** Horizontal pill progress bar. */
export function ProgressBar({ value, tone = "rose", label }: { value: number; tone?: "rose" | "cocoa" | "blush"; label?: string }) {
  const tones = { rose: "bg-rose", cocoa: "bg-cocoa", blush: "bg-blush-deep" };
  return (
    <div>
      {label && (
        <div className="mb-1.5 flex justify-between text-xs text-cocoa-muted">
          <span>{label}</span>
          <span className="font-semibold text-cocoa">{Math.round(value)}%</span>
        </div>
      )}
      <div className="h-2.5 overflow-hidden rounded-pill bg-white/70" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
        <div className={cn("h-full rounded-pill transition-all duration-700", tones[tone])} style={{ width: `${Math.max(2, Math.min(100, value))}%` }} />
      </div>
    </div>
  );
}

/** Decorative sparkle (4-point star) from the reference art. */
export function Sparkle({ className, size = 18 }: { className?: string; size?: number }) {
  return (
    <svg className={cn("sparkle text-white", className)} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 0c.6 6.2 5.2 11.4 12 12-6.8.6-11.4 5.8-12 12-.6-6.2-5.2-11.4-12-12C6.8 11.4 11.4 6.2 12 0Z" />
    </svg>
  );
}

/** Heart detail for branding. */
export function Heart({ className, size = 14 }: { className?: string; size?: number }) {
  return (
    <svg className={cn("inline-block", className)} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 21s-7.5-4.7-9.6-9.2C.7 8.2 2.6 4.5 6.2 4c2.2-.3 4.3.8 5.8 2.6C13.5 4.8 15.6 3.7 17.8 4c3.6.5 5.5 4.2 3.8 7.8C19.5 16.3 12 21 12 21Z" />
    </svg>
  );
}
