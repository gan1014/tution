import { getRepo } from "@/lib/data";
import { AnnouncementsClient } from "@/components/features/announcements-client";

export const metadata = { title: "Notices" };

export default async function AnnouncementsPage() {
  const repo = await getRepo();
  const [announcements, classes, students] = await Promise.all([
    repo.listAnnouncements(),
    repo.listClasses(),
    repo.listStudents(),
  ]);
  return <AnnouncementsClient announcements={announcements} classes={classes} students={students} />;
}
