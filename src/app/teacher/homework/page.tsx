import { getRepo } from "@/lib/data";
import { HomeworkClient } from "@/components/features/homework-client";

export const metadata = { title: "Homework" };

export default async function HomeworkPage() {
  const repo = await getRepo();
  const [homework, classes] = await Promise.all([repo.listHomework(), repo.listClasses()]);
  return <HomeworkClient homework={homework} classes={classes} />;
}
