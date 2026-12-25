import { getRepo } from "@/lib/data";
import { TestsClient } from "@/components/features/tests-client";

export const metadata = { title: "Tests & exams" };

export default async function TestsPage() {
  const repo = await getRepo();
  const [tests, classes] = await Promise.all([repo.listTests(), repo.listClasses()]);
  return <TestsClient tests={tests} classes={classes} />;
}
