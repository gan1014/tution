import Link from "next/link";
import { getRepo } from "@/lib/data";
import { getSessionUser } from "@/lib/auth/session";
import { ParentHomeClient } from "@/components/features/parent-home-client";
import { EmptyState } from "@/components/ui/primitives";
import { Heart } from "@/components/ui/primitives";
import { redirect } from "next/navigation";

export const metadata = { title: "Home" };

export default async function ParentHomePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const repo = await getRepo();
  const children = await repo.getMyChildren();

  if (children.length === 0) {
    return (
      <div className="animate-fade-in pt-6">
        <EmptyState
          title="No children linked"
          body="Ask the teacher to link your account to your child. Once linked, attendance, homework, fees and results appear here."
          icon={<Heart size={34} />}
        />
      </div>
    );
  }

  const perChild = await Promise.all(
    children.map(async (c) => {
      const [attendance, feeSummary, homework] = await Promise.all([
        repo.getStudentAttendance(c.id, 30),
        repo.getStudentFeeSummary(c.id),
        repo.listHomework({ student_id: c.id }),
      ]);
      return {
        childId: c.id,
        attendance,
        feeBalance: feeSummary.balance,
        feeTotal: feeSummary.total,
        feePaid: feeSummary.paid,
        homework,
      };
    })
  );

  const [leave, announcements] = await Promise.all([
    repo.listLeave(),
    repo.listAnnouncements(),
  ]);

  const myLeave = leave.filter((l) => children.some((c) => c.id === l.student_id));

  return (
    <ParentHomeClient
      user={{ full_name: user.full_name }}
      children={children}
      primaryId={children[0].id}
      perChild={perChild}
      leave={myLeave}
      announcements={announcements}
    />
  );
}
