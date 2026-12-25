import { getSessionUser } from "@/lib/auth/session";
import { isDemoMode } from "@/lib/data";
import { SettingsClient } from "@/components/features/settings-client";
import { Logo } from "@/components/brand/logo";
import { redirect } from "next/navigation";

export const metadata = { title: "Settings" };

export default async function TeacherSettingsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  return (
    <div className="mx-auto max-w-2xl space-y-5 animate-fade-in">
      <div className="pt-2 text-center">
        <Logo size="md" className="justify-center" />
      </div>
      <SettingsClient
        user={{ full_name: user.full_name, role: user.role, locale: user.locale, phone: user.phone ?? null }}
        demo={isDemoMode()}
      />
    </div>
  );
}
