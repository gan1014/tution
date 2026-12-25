import { getRepo } from "@/lib/data";
import { AttendanceClient } from "@/components/features/attendance-client";
import { todayISO } from "@/lib/utils";

export const metadata = { title: "Attendance" };

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; class_id?: string }>;
}) {
  const sp = await searchParams;
  const repo = await getRepo();
  const classes = await repo.listClasses();
  const date = sp.date ?? todayISO();
  const classId = sp.class_id ?? classes[0]?.id ?? "";

  let members: Awaited<ReturnType<typeof repo.getClassMembers>> = [];
  let existing: Awaited<ReturnType<typeof repo.getAttendance>> = { session: null, records: [] };
  if (classId) {
    const [m, e] = await Promise.all([repo.getClassMembers(classId), repo.getAttendance(date, classId)]);
    members = m;
    existing = e;
  }
  const month = date.slice(0, 7);
  const summary = classId ? await repo.getMonthAttendance(classId, month) : [];

  return (
    <AttendanceClient key={`${date}:${classId}`} classes={classes} members={members} existing={existing} date={date} classId={classId} monthSummary={summary} />
  );
}
