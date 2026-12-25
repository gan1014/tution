import { getRepo } from "@/lib/data";
import { StudentsClient } from "@/components/features/students-client";

export const metadata = { title: "Students" };

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; class_id?: string; status?: string }>;
}) {
  const sp = await searchParams;
  const repo = await getRepo();
  const [students, classes] = await Promise.all([
    repo.listStudents({ q: sp.q, class_id: sp.class_id, status: (sp.status as "active" | "archived" | "all") ?? "active" }),
    repo.listClasses(),
  ]);
  return <StudentsClient students={students} classes={classes} initialQuery={sp.q ?? ""} initialStatus={sp.status ?? "active"} />;
}
