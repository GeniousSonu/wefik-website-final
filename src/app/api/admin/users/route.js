import { NextResponse } from "next/server";
import {
  isPortalEnabled,
  requireServerPermission,
  createServerSupabaseClient,
} from "@/lib/auth/server";
import { PERMISSIONS, canModifyRole } from "@/lib/auth/rbac";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isPortalEnabled()) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const authCheck = await requireServerPermission(PERMISSIONS.USERS_READ);
  if (!authCheck.authorized) {
    return NextResponse.json(
      { error: authCheck.error },
      { status: authCheck.status }
    );
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ users: [] });
  }

  const { data: users, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, status")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ users: users || [] });
}

export async function POST(req) {
  if (!isPortalEnabled()) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const authCheck = await requireServerPermission(PERMISSIONS.USERS_ROLES);
  if (!authCheck.authorized) {
    return NextResponse.json(
      { error: authCheck.error },
      { status: authCheck.status }
    );
  }

  try {
    const body = await req.json();
    const { targetUserId, newRole } = body;

    if (!targetUserId || !newRole) {
      return NextResponse.json(
        { error: "targetUserId and newRole are required." },
        { status: 400 }
      );
    }

    const canChange = canModifyRole(
      authCheck.user.id,
      authCheck.profile.role,
      targetUserId
    );
    if (!canChange) {
      return NextResponse.json(
        {
          error: "Security Policy Violation: You cannot modify your own role.",
        },
        { status: 403 }
      );
    }

    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "Database service unavailable." },
        { status: 503 }
      );
    }

    const { error } = await supabase
      .from("profiles")
      .update({ role: newRole })
      .eq("id", targetUserId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: `Role successfully updated to ${newRole}`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || "Failed to update role." },
      { status: 500 }
    );
  }
}
