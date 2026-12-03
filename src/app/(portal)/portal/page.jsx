import { redirect } from "next/navigation";
import { requireServerPermission } from "@/lib/auth/server";
import { PERMISSIONS } from "@/lib/auth/rbac";
import PortalClient from "./PortalClient";

export const dynamic = "force-dynamic";

export default async function PortalDashboardPage() {
  const authCheck = await requireServerPermission(PERMISSIONS.USERS_READ);

  if (!authCheck.authorized) {
    redirect("/login");
  }

  return <PortalClient profile={authCheck.profile} />;
}
