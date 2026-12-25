import { getRepo } from "@/lib/data";
import { LeaveClient } from "@/components/features/leave-client";

export const metadata = { title: "Leave requests" };

export default async function LeavePage() {
  const repo = await getRepo();
  const leave = await repo.listLeave();
  return <LeaveClient requests={leave} />;
}
