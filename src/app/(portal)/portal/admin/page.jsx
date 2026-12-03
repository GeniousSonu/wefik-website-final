import { redirect } from "next/navigation";
import {
  requireServerPermission,
  createServerSupabaseClient,
} from "@/lib/auth/server";
import { PERMISSIONS } from "@/lib/auth/rbac";
import AdminClient from "./AdminClient";

export const dynamic = "force-dynamic";

export default async function AdminAccessPage() {
  const authCheck = await requireServerPermission(PERMISSIONS.USERS_ROLES);

  if (!authCheck.authorized) {
    redirect(authCheck.status === 403 ? "/portal" : "/login");
  }

  let users = [];
  let auditLogs = [];

  const supabase = await createServerSupabaseClient();
  if (supabase) {
    const [{ data: userRows }, { data: auditRows }] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, email, full_name, role, status")
        .order("created_at", { ascending: false }),
      supabase
        .from("audit_logs")
        .select("id, actor, action, timestamp")
        .order("timestamp", { ascending: false }),
    ]);

    users = userRows || [];
    auditLogs = auditRows || [];
  }

  return (
    <AdminClient
      currentUser={authCheck.profile}
      initialUsers={users}
      initialAuditLogs={auditLogs}
    />
  );
}
