import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Initials for avatar circles. */
export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

/** Currency formatting — Indian rupees by default. */
export function inr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function formatDate(iso: string, locale: "en" | "ta" = "en"): string {
  if (!iso) return "—";
  const d = new Date(iso + (iso.length === 10 ? "T00:00:00" : ""));
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(locale === "ta" ? "ta-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDayShort(iso: string, locale: "en" | "ta" = "en"): string {
  if (!iso) return "—";
  const d = new Date(iso + (iso.length === 10 ? "T00:00:00" : ""));
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(locale === "ta" ? "ta-IN" : "en-IN", {
    day: "numeric",
    month: "short",
  });
}

export function todayISO(): string {
  const d = new Date();
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
}

export function monthLabel(date: Date, locale: "en" | "ta" = "en"): string {
  return date.toLocaleDateString(locale === "ta" ? "ta-IN" : "en-IN", {
    month: "long",
    year: "numeric",
  });
}

/** Encoded wa.me link — never invent the number; it comes from env. */
export function whatsappLink(number: string | undefined, message: string): string | null {
  const digits = (number ?? "").replace(/\D/g, "");
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function pct(part: number, whole: number): number | null {
  if (!whole) return null;
  return Math.round((part / whole) * 1000) / 10;
}

/** Level → 0..1 for progress bars. */
export const LEVEL_ORDER = [
  "not_started",
  "learning",
  "needs_practice",
  "completed",
  "mastered",
] as const;

export function levelValue(level: string): number {
  const i = LEVEL_ORDER.indexOf(level as (typeof LEVEL_ORDER)[number]);
  return i < 0 ? 0 : (i + 1) / LEVEL_ORDER.length;
}

/** Safe base64 for demo session cookie (browser + node). */
export function b64encode(obj: unknown): string {
  const json = JSON.stringify(obj);
  if (typeof Buffer !== "undefined") return Buffer.from(json, "utf8").toString("base64url");
  return btoa(unescape(encodeURIComponent(json)));
}

export function b64decode<T>(s: string): T | null {
  try {
    if (typeof Buffer !== "undefined") return JSON.parse(Buffer.from(s, "base64url").toString("utf8")) as T;
    return JSON.parse(decodeURIComponent(escape(atob(s)))) as T;
  } catch {
    return null;
  }
}
