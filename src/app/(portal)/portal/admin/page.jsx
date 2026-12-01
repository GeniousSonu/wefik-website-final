"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Users,
  UserPlus,
  History,
  ArrowLeft,
  X,
  AlertCircle,
  CheckCircle,
} from "lucide-react";
import { ROLES, canModifyRole } from "@/lib/auth/rbac";
import { supabase } from "@/lib/supabase";

export default function AdminAccessPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [activeTab, setActiveTab] = useState("users");
  const [loading, setLoading] = useState(true);
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    email: "",
    full_name: "",
    role: ROLES.EMPLOYEE,
  });
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    async function initAdmin() {
      const isConfigured = Boolean(
        process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      );

      if (!isConfigured) {
        router.replace("/login");
        return;
      }

      try {
        const {
          data: { user },
          error,
        } = await supabase.auth.getUser();
        if (error || !user) {
          router.replace("/login");
          return;
        }

        const { data: profile } = await supabase
          .from("profiles")
          .select("id, email, full_name, role, status")
          .eq("id", user.id)
          .single();

        if (
          !profile ||
          (profile.role !== "admin" && profile.role !== "super_admin")
        ) {
          router.replace("/portal");
          return;
        }

        setCurrentUser(profile);

        // Fetch users from API
        const usersRes = await fetch("/api/admin/users");
        if (usersRes.ok) {
          const uData = await usersRes.json();
          setUsers(uData.users || []);
        }

        // Fetch audit logs
        const auditRes = await fetch("/api/admin/audit");
        if (auditRes.ok) {
          const aData = await auditRes.json();
          setAuditLogs(aData.auditLogs || []);
        }
      } catch {
        router.replace("/login");
      } finally {
        setLoading(false);
      }
    }

    initAdmin();
  }, [router]);

  if (loading || !currentUser) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-xs text-[var(--color-text-muted,#5a6e3a)]">
        Verifying admin authorization...
      </div>
    );
  }

  const handleRoleChange = async (targetUserId, newRole) => {
    if (!canModifyRole(currentUser.id, currentUser.role, targetUserId)) {
      alert("Policy: You cannot edit your own role.");
      return;
    }

    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId, newRole }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Update failed");
      }

      setUsers((prev) =>
        prev.map((u) => (u.id === targetUserId ? { ...u, role: newRole } : u))
      );
      setStatusMsg("Role updated.");
      setTimeout(() => setStatusMsg(""), 3000);
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Link
            href="/portal"
            className="mb-1 inline-flex items-center gap-1.5 text-xs text-[var(--color-text-muted,#5a6e3a)] hover:text-[var(--color-accent,#51731a)] dark:text-[var(--color-text-muted,#c8ccd4)] dark:hover:text-[var(--color-accent,#a3e635)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Portal Home</span>
          </Link>
          <h1 className="text-2xl font-bold tracking-tight">
            Access Management
          </h1>
          <p className="text-xs text-[var(--color-text-muted,#5a6e3a)] dark:text-[var(--color-text-muted,#c8ccd4)]">
            Manage staff roles and review audit logs
          </p>
        </div>

        <button
          onClick={() => setIsInviteOpen(true)}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-[var(--color-accent,#51731a)] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[var(--color-accent-hover,#3a5212)] sm:self-center"
        >
          <UserPlus className="h-4 w-4" />
          <span>Invite User</span>
        </button>
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-600 dark:text-emerald-400">
          <CheckCircle className="h-4 w-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 border-b border-[var(--color-border,#dde8c0)] pb-1 dark:border-[var(--color-border,#1e1e1e)]">
        <button
          onClick={() => setActiveTab("users")}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === "users"
              ? "bg-[var(--color-bg-card,#ffffff)] text-[var(--color-accent,#51731a)] shadow-sm dark:bg-[var(--color-bg-card,#141414)] dark:text-[var(--color-accent,#a3e635)]"
              : "text-[var(--color-text-muted,#5a6e3a)] hover:text-current dark:text-[var(--color-text-muted,#c8ccd4)]"
          }`}
        >
          <Users className="h-4 w-4" />
          <span>Team Directory ({users.length})</span>
        </button>
        <button
          onClick={() => setActiveTab("audit")}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === "audit"
              ? "bg-[var(--color-bg-card,#ffffff)] text-[var(--color-accent,#51731a)] shadow-sm dark:bg-[var(--color-bg-card,#141414)] dark:text-[var(--color-accent,#a3e635)]"
              : "text-[var(--color-text-muted,#5a6e3a)] hover:text-current dark:text-[var(--color-text-muted,#c8ccd4)]"
          }`}
        >
          <History className="h-4 w-4" />
          <span>Audit Log ({auditLogs.length})</span>
        </button>
      </div>

      {activeTab === "users" ? (
        <div className="overflow-hidden rounded-2xl border border-[var(--color-border,#dde8c0)] bg-[var(--color-bg-card,#ffffff)] shadow-sm dark:border-[var(--color-border,#1e1e1e)] dark:bg-[var(--color-bg-card,#141414)]">
          {users.length === 0 ? (
            <div className="p-8 text-center text-xs text-[var(--color-text-muted,#5a6e3a)]">
              No users found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--color-border,#dde8c0)] bg-[var(--color-bg-secondary,#eef4de)] text-[var(--color-text-muted,#5a6e3a)] dark:border-[var(--color-border,#222222)] dark:bg-[var(--color-bg-secondary,#161616)] dark:text-[var(--color-text-muted,#c8ccd4)]">
                  <tr>
                    <th className="p-4 font-semibold">User</th>
                    <th className="p-4 font-semibold">Role</th>
                    <th className="p-4 font-semibold">Status</th>
                    <th className="p-4 font-semibold">Assign Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border,#dde8c0)] dark:divide-[var(--color-border,#1e1e1e)]">
                  {users.map((u) => {
                    const isSelf = u.id === currentUser.id;
                    return (
                      <tr key={u.id}>
                        <td className="p-4">
                          <div className="font-semibold text-[var(--color-text-primary,#0f1a05)] dark:text-white">
                            {u.full_name}{" "}
                            {isSelf && (
                              <span className="font-mono text-[10px] text-emerald-500">
                                (You)
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[var(--color-text-muted,#5a6e3a)] dark:text-[var(--color-text-muted,#c8ccd4)]">
                            {u.email}
                          </div>
                        </td>
                        <td className="p-4">
                          <span className="inline-block rounded bg-[var(--color-accent-subtle,#d4f07a)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--color-accent,#51731a)] uppercase dark:bg-[var(--color-accent-subtle,#1e2e08)] dark:text-[var(--color-accent,#a3e635)]">
                            {u.role}
                          </span>
                        </td>
                        <td className="p-4">
                          <span className="inline-block rounded bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 uppercase dark:text-emerald-400">
                            {u.status}
                          </span>
                        </td>
                        <td className="p-4">
                          {isSelf ? (
                            <span className="text-[11px] text-[var(--color-text-subtle,#8fa060)] italic dark:text-[var(--color-text-subtle,#666666)]">
                              Cannot edit own role
                            </span>
                          ) : (
                            <select
                              value={u.role}
                              onChange={(e) =>
                                handleRoleChange(u.id, e.target.value)
                              }
                              className="rounded border border-[var(--color-border,#dde8c0)] bg-[var(--color-bg-primary,#f5f8ee)] px-2 py-1 text-xs dark:border-[var(--color-border,#262626)] dark:bg-[var(--color-bg-primary,#0a0a0a)]"
                            >
                              <option value={ROLES.VIEWER}>Viewer</option>
                              <option value={ROLES.EMPLOYEE}>Employee</option>
                              <option value={ROLES.MANAGER}>Manager</option>
                              <option value={ROLES.ADMIN}>Admin</option>
                            </select>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[var(--color-border,#dde8c0)] bg-[var(--color-bg-card,#ffffff)] shadow-sm dark:border-[var(--color-border,#1e1e1e)] dark:bg-[var(--color-bg-card,#141414)]">
          {auditLogs.length === 0 ? (
            <div className="p-8 text-center text-xs text-[var(--color-text-muted,#5a6e3a)]">
              No audit logs recorded.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--color-border,#dde8c0)] bg-[var(--color-bg-secondary,#eef4de)] text-[var(--color-text-muted,#5a6e3a)] dark:border-[var(--color-border,#222222)] dark:bg-[var(--color-bg-secondary,#161616)] dark:text-[var(--color-text-muted,#c8ccd4)]">
                  <tr>
                    <th className="p-4 font-semibold">Timestamp</th>
                    <th className="p-4 font-semibold">Actor</th>
                    <th className="p-4 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border,#dde8c0)] font-mono text-[11px] dark:divide-[var(--color-border,#1e1e1e)]">
                  {auditLogs.map((log, idx) => (
                    <tr key={idx}>
                      <td className="p-4">
                        {new Date(log.timestamp).toLocaleString()}
                      </td>
                      <td className="p-4">{log.actor}</td>
                      <td className="p-4">{log.action}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
