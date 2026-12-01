import { NextResponse } from "next/server";
import {
  isPortalEnabled,
  requireServerPermission,
  createServerSupabaseClient,
} from "@/lib/auth/server";
import { PERMISSIONS } from "@/lib/auth/rbac";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isPortalEnabled()) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const authCheck = await requireServerPermission(PERMISSIONS.AUDIT_READ);
  if (!authCheck.authorized) {
    return NextResponse.json(
      { error: authCheck.error },
      { status: authCheck.status }
    );
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ auditLogs: [] });
  }

  const { data: auditLogs, error } = await supabase
    .from("audit_logs")
    .select("id, actor, action, timestamp")
    .order("timestamp", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ auditLogs: auditLogs || [] });
}
