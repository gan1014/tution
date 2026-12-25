import { getRepo } from "@/lib/data";
import { GroupsClient } from "@/components/features/groups-client";

export const metadata = { title: "Groups" };

export default async function GroupsPage() {
  const repo = await getRepo();
  const [classes, students] = await Promise.all([
    repo.listClasses({ include_archived: true }),
    repo.listStudents(),
  ]);
  return <GroupsClient classes={classes} students={students} />;
}
