import { notFound } from "next/navigation";
import { getRepo } from "@/lib/data";
import { MarksClient } from "@/components/features/marks-client";

export const metadata = { title: "Enter marks" };

export default async function TestMarksPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const repo = await getRepo();
  const tests = await repo.listTests();
  const test = tests.find((x) => x.id === id);
  if (!test) notFound();

  const [results, members] = await Promise.all([
    repo.getResults(id),
    test.class_id ? repo.getClassMembers(test.class_id) : Promise.resolve([]),
  ]);

  return <MarksClient test={test} results={results} members={members} />;
}
