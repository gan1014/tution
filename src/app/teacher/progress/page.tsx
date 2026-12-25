import { getRepo } from "@/lib/data";
import { ProgressClient } from "@/components/features/progress-client";

export const metadata = { title: "Academic progress" };

export default async function ProgressPage() {
  const repo = await getRepo();
  const [progress, students] = await Promise.all([repo.listProgress(), repo.listStudents()]);
  return <ProgressClient progress={progress} students={students} />;
}
