import { getRepo } from "@/lib/data";
import { getSessionUser } from "@/lib/auth/session";
import { ParentHomeworkClient } from "@/components/features/parent-homework-client";
import { EmptyState } from "@/components/ui/primitives";
import { ClipboardList } from "lucide-react";
import { redirect } from "next/navigation";

export const metadata = { title: "Homework" };

export default async function ParentHomeworkPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const repo = await getRepo();
  const children = await repo.getMyChildren();
  if (children.length === 0) {
    return (
      <div className="animate-fade-in pt-6">
        <EmptyState title="No children linked" body="Ask the teacher to link your account." icon={<ClipboardList size={32} />} />
      </div>
    );
  }

  const homeworkByChild = await Promise.all(
    children.map(async (c) => ({
      child: c,
      homework: await repo.listHomework({ student_id: c.id }),
      submissions: await repo.getStudentSubmissions(c.id),
    }))
  );

  return <ParentHomeworkClient homeworkByChild={homeworkByChild} />;
}
