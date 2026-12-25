import { getSessionUser } from "@/lib/auth/session";
import { MessagesClient } from "@/components/features/messages-client";
import { redirect } from "next/navigation";

export const metadata = { title: "Contact teacher" };

export default async function ParentMessagesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return <MessagesClient userName={user.full_name} />;
}
