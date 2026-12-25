import { notFound, redirect } from "next/navigation";
import { getRepo } from "@/lib/data";
import { getSessionUser } from "@/lib/auth/session";
import { ChildDetailClient } from "@/components/features/child-detail-client";

export const metadata = { title: "My child" };

export default async function ChildDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const { tab } = await searchParams;
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const repo = await getRepo();
  // Parent isolation: only own children are visible.
  const children = await repo.getMyChildren();
  const child = children.find((c) => c.id === id);
  if (!child) notFound();

  const [attendance, feeSummary, results, progress, lessons, homework] = await Promise.all([
    repo.getStudentAttendance(id, 60),
    repo.getStudentFeeSummary(id),
    repo.getStudentResults(id),
    repo.listProgress({ student_id: id }),
    repo.listLessons({ student_id: id, limit: 15 }),
    repo.listHomework({ student_id: id }),
  ]);

  return (
    <ChildDetailClient
      child={child}
      initialTab={(tab as "overview" | "attendance" | "lessons" | "homework" | "progress" | "tests" | "fees") ?? "overview"}
      attendance={attendance}
      feeSummary={feeSummary}
      results={results}
      progress={progress}
      lessons={lessons}
      homework={homework}
    />
  );
}
