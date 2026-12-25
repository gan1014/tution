import { notFound } from "next/navigation";
import { getRepo } from "@/lib/data";
import { StudentDetailClient } from "@/components/features/student-detail-client";

export const metadata = { title: "Student profile" };

export default async function StudentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const repo = await getRepo();
  const student = await repo.getStudent(id);
  if (!student) notFound();

  const [attendance, homework, results, feeSummary, progress, parents, lessons] = await Promise.all([
    repo.getStudentAttendance(id, 40),
    repo.listHomework({ student_id: id }),
    repo.getStudentResults(id),
    repo.getStudentFeeSummary(id),
    repo.listProgress({ student_id: id }),
    repo.listParents(),
    repo.listLessons({ student_id: id, limit: 20 }),
  ]);

  const linkedParents = parents.filter((p) => p.children.some((c) => c.id === id));

  return (
    <StudentDetailClient
      student={student}
      attendance={attendance}
      homework={homework}
      results={results}
      feeSummary={feeSummary}
      progress={progress}
      lessons={lessons}
      linkedParents={linkedParents}
      allParents={parents}
    />
  );
}
