import { getRepo } from "@/lib/data";
import { ParentsClient } from "@/components/features/parents-client";

export const metadata = { title: "Parents" };

export default async function ParentsPage() {
  const repo = await getRepo();
  const [parents, students] = await Promise.all([repo.listParents(), repo.listStudents()]);
  return <ParentsClient parents={parents} students={students} />;
}
