import { Logo } from "@/components/brand/logo";
import { WifiOff } from "lucide-react";

export const metadata = { title: "Offline — The Girls" };

export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="flex size-20 items-center justify-center rounded-full bg-white/60 text-cocoa">
        <WifiOff size={34} />
      </div>
      <Logo size="md" />
      <div>
        <h1 className="font-display text-2xl font-semibold text-cocoa">You are offline</h1>
        <p className="mt-1.5 max-w-xs text-sm text-cocoa-muted">
          Please check your connection. Your data is safe — this page will refresh automatically when you are back online.
        </p>
      </div>
      <button className="btn-primary" onClick={undefined} data-retry>
        Try again
      </button>
      <script
        dangerouslySetInnerHTML={{
          __html: `document.querySelector('[data-retry]')?.addEventListener('click',()=>location.reload());`,
        }}
      />
    </main>
  );
}
