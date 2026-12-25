import { notFound } from "next/navigation";
import { getRepo } from "@/lib/data";
import { SubmissionsClient } from "@/components/features/submissions-client";

export const metadata = { title: "Homework review" };

export default async function HomeworkDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const repo = await getRepo();
  const all = await repo.listHomework();
  const homework = all.find((h) => h.id === id);
  if (!homework) notFound();

  const [submissions, members] = await Promise.all([
    repo.listSubmissions(id),
    homework.class_id ? repo.getClassMembers(homework.class_id) : Promise.resolve([]),
  ]);

  return <SubmissionsClient homework={homework} submissions={submissions} members={members} />;
}
