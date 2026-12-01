import { redirect } from "next/navigation";
import { requireServerPermission } from "@/lib/auth/server";
import { PERMISSIONS } from "@/lib/auth/rbac";

export const dynamic = "force-dynamic";

export const metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AuthenticatedPortalLayout({ children }) {
  const authCheck = await requireServerPermission(PERMISSIONS.USERS_READ);

  if (!authCheck.authorized) {
    redirect("/login");
  }

  return children;
}
