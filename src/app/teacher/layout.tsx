import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/shell";
import { getSessionUser } from "@/lib/auth/session";

export const metadata = { title: "Teacher workspace" };

export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  // Server-side authorization — never trust the client.
  if (!user) redirect("/login");
  if (user.role !== "teacher") redirect("/parent");

  return <AppShell user={user}>{children}</AppShell>;
}
