import { getRepo } from "@/lib/data";
import { LessonsClient } from "@/components/features/lessons-client";

export const metadata = { title: "Daily lessons" };

export default async function LessonsPage() {
  const repo = await getRepo();
  const [lessons, classes] = await Promise.all([repo.listLessons(), repo.listClasses()]);
  return <LessonsClient lessons={lessons} classes={classes} />;
}
