import { cn } from "@/lib/utils";
import { Heart } from "@/components/ui/primitives";

/**
 * THE GIRLS wordmark — calligraphic script with a delicate heart detail.
 * Uses the self-hosted Great Vibes script (loaded on the page), so it stays
 * crisp at every size and works on light/pink backgrounds.
 */
export function Logo({
  className,
  size = "md",
  mono,
}: {
  className?: string;
  size?: "sm" | "md" | "lg";
  mono?: boolean;
}) {
  const textSizes = {
    sm: "text-[26px]",
    md: "text-[38px] sm:text-[44px]",
    lg: "text-[52px] sm:text-[64px]",
  };
  return (
    <span className={cn("relative inline-flex items-baseline select-none", className)} aria-label="The Girls">
      <span
        className={cn(
          "font-script leading-none tracking-wide",
          textSizes[size],
          mono ? "text-current" : "text-cocoa"
        )}
      >
        The Girls
      </span>
      <Heart
        className={cn("translate-x-1 -translate-y-3", mono ? "text-current opacity-80" : "text-rose")}
        size={size === "lg" ? 20 : size === "md" ? 15 : 11}
      />
    </span>
  );
}

/** Compact monogram for favicons / tight spaces. */
export function Monogram({ className, size = 40 }: { className?: string; size?: number }) {
  return (
    <span
      className={cn("inline-flex items-center justify-center rounded-full bg-rose text-cocoa", className)}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <span className="font-script leading-none" style={{ fontSize: size * 0.62, paddingTop: size * 0.08 }}>
        G
      </span>
    </span>
  );
}

/** Login/hero decorative flourish — wavy line + sparkles from the reference art. */
export function Flourish({ className }: { className?: string }) {
  return (
    <svg className={cn("pointer-events-none", className)} viewBox="0 0 320 120" fill="none" aria-hidden>
      <path
        d="M-10 96 C 60 96, 70 18, 140 30 S 250 96, 330 40"
        stroke="rgba(53,39,45,0.55)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path d="M140 6c.9 6.4 5 11.4 11.6 12-6.6.6-10.7 5.6-11.6 12-.9-6.4-5-11.4-11.6-12 6.6-.6 10.7-5.6 11.6-12Z" fill="rgba(255,255,255,0.95)" />
      <path d="M262 62c.6 4.4 3.4 7.8 7.9 8.2-4.5.4-7.3 3.8-7.9 8.2-.6-4.4-3.4-7.8-7.9-8.2 4.5-.4 7.3-3.8 7.9-8.2Z" fill="rgba(255,255,255,0.8)" />
    </svg>
  );
}
