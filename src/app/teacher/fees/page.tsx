import { getRepo } from "@/lib/data";
import { FeeClientImpl } from "@/components/features/fees-client";

export const metadata = { title: "Fees" };

export default async function FeesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const sp = await searchParams;
  const repo = await getRepo();
  const [periods, payments, students] = await Promise.all([
    repo.listFeePeriods({ status: sp.status ?? "all" }),
    repo.listPayments(),
    repo.listStudents(),
  ]);
  return <FeeClientImpl periods={periods} payments={payments} students={students} initialStatus={sp.status ?? "all"} />;
}
