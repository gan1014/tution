import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";

/** Entry point — sends visitors to the right workspace. */
export default async function Home() {
  const user = await getSessionUser();
  if (user) redirect(user.role === "teacher" ? "/teacher" : "/parent");
  redirect("/login");
}
