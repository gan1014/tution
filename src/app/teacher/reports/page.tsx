import { getRepo } from "@/lib/data";
import { ReportsClient } from "@/components/features/reports-client";

export const metadata = { title: "Reports" };

export default async function ReportsPage() {
  const repo = await getRepo();
  const [students, classes, tests, feePeriods, payments] = await Promise.all([
    repo.listStudents({ status: "all" }),
    repo.listClasses(),
    repo.listTests(),
    repo.listFeePeriods(),
    repo.listPayments({ verification: "verified" }),
  ]);
  const attendanceByStudent = new Map<string, { date: string; status: string }[]>();
  await Promise.all(
    students.slice(0, 30).map(async (s) => {
      const rows = await repo.getStudentAttendance(s.id, 60);
      attendanceByStudent.set(s.id, rows);
    })
  );
  return (
    <ReportsClient
      students={students}
      classes={classes}
      tests={tests}
      feePeriods={feePeriods}
      payments={payments}
      attendanceByStudent={[...attendanceByStudent.entries()]}
    />
  );
}
