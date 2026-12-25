import { getRepo } from "@/lib/data";
import { getSessionUser } from "@/lib/auth/session";
import { ParentNoticesClient } from "@/components/features/parent-notices-client";
import { redirect } from "next/navigation";

export const metadata = { title: "Notices" };

export default async function ParentNoticesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const repo = await getRepo();
  const announcements = await repo.listAnnouncements();
  return <ParentNoticesClient announcements={announcements} />;
}
