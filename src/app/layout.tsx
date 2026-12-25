import type { Metadata, Viewport } from "next";
import "./fonts.css";
import "./globals.css";
import { I18nProvider } from "@/components/providers/i18n-provider";
import { ServiceWorkerRegister } from "@/components/providers/sw-register";
import { getLocale } from "@/lib/auth/session";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: {
    default: "The Girls — Tuition Management",
    template: "%s · The Girls",
  },
  description:
    "The Girls — a warm, simple tuition management platform for teachers and parents: attendance, homework, tests, fees and more.",
  manifest: "/manifest.webmanifest",
  applicationName: "The Girls",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "The Girls",
  },
  icons: {
    icon: [
      { url: "/icons/favicon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "The Girls — Tuition Management",
    description: "Record once. Parents see everything. Attendance, homework, tests and fees in one beautiful place.",
    siteName: "The Girls",
  },
};

export const viewport: Viewport = {
  themeColor: "#FDB7DC",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale}>
      <body className="min-h-dvh">
        <I18nProvider initialLocale={locale} key={locale}>
          {children}
        </I18nProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
