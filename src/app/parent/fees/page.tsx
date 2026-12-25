import { getRepo } from "@/lib/data";
import { getSessionUser } from "@/lib/auth/session";
import { ParentFeesClient } from "@/components/features/parent-fees-client";
import { EmptyState } from "@/components/ui/primitives";
import { Coins } from "lucide-react";
import { redirect } from "next/navigation";

export const metadata = { title: "Fees" };

export default async function ParentFeesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const repo = await getRepo();
  const children = await repo.getMyChildren();
  if (children.length === 0) {
    return (
      <div className="animate-fade-in pt-6">
        <EmptyState title="No children linked" body="Ask the teacher to link your account." icon={<Coins size={32} />} />
      </div>
    );
  }

  const data = await Promise.all(
    children.map(async (c) => ({
      child: c,
      summary: await repo.getStudentFeeSummary(c.id),
      allPayments: await repo.listPayments({ student_id: c.id }),
    }))
  );

  return <ParentFeesClient data={data} />;
}
