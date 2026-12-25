import { getRepo } from "@/lib/data";
import { getSessionUser } from "@/lib/auth/session";
import { ParentLeaveClient } from "@/components/features/parent-leave-client";
import { redirect } from "next/navigation";

export const metadata = { title: "Leave" };

export default async function ParentLeavePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const repo = await getRepo();
  const [children, allLeave] = await Promise.all([repo.getMyChildren(), repo.listLeave()]);
  const mine = allLeave.filter((l) => children.some((c) => c.id === l.student_id));
  return <ParentLeaveClient requests={mine} children={children} />;
}
