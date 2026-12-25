import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/shell";
import { getSessionUser } from "@/lib/auth/session";

export const metadata = { title: "Parent portal" };

export default async function ParentLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  // Server-side authorization — parents only.
  if (!user) redirect("/login");
  if (user.role !== "parent") redirect("/teacher");

  return <AppShell user={user}>{children}</AppShell>;
}
