"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Users,
  MessageSquare,
  FileEdit,
  ExternalLink,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function PortalDashboardPage() {
  const router = useRouter();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadSession() {
      const isConfigured = Boolean(
        process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      );

      if (!isConfigured) {
        // Fail closed immediately: redirect to login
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

        const { data, error: profileErr } = await supabase
          .from("profiles")
          .select("id, email, full_name, role, status")
          .eq("id", user.id)
          .single();

        if (profileErr || !data || data.status !== "active") {
          router.replace("/login");
          return;
        }

        setProfile(data);
      } catch {
        router.replace("/login");
      } finally {
        setLoading(false);
      }
    }

    loadSession();
  }, [router]);

  if (loading || !profile) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-xs text-[var(--color-text-muted,#5a6e3a)]">
        Checking session...
      </div>
    );
  }

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.replace("/login");
  };

  const isAdmin = profile.role === "admin" || profile.role === "super_admin";

  return (
    <div className="space-y-8">
      {/* Profile Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--color-border,#dde8c0)] bg-[var(--color-bg-card,#ffffff)] p-6 shadow-sm sm:flex-row sm:items-center sm:p-8 dark:border-[var(--color-border,#1e1e1e)] dark:bg-[var(--color-bg-card,#141414)]">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 rounded-full bg-[var(--color-accent-subtle,#d4f07a)] px-2.5 py-0.5 text-[11px] font-semibold tracking-wider text-[var(--color-accent,#51731a)] uppercase dark:bg-[var(--color-accent-subtle,#1e2e08)] dark:text-[var(--color-accent,#a3e635)]">
            {profile.role.replace("_", " ")}
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Welcome back, {profile.full_name}
          </h1>
          <p className="text-xs text-[var(--color-text-muted,#5a6e3a)] dark:text-[var(--color-text-muted,#c8ccd4)]">
            Signed in as <span className="font-mono">{profile.email}</span>
          </p>
        </div>

        <button
          onClick={handleSignOut}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-[var(--color-border,#dde8c0)] px-4 py-2 text-xs font-semibold text-[var(--color-text-primary,#0f1a05)] transition-colors hover:bg-[var(--color-bg-secondary,#eef4de)] sm:self-center dark:border-[var(--color-border,#262626)] dark:text-white dark:hover:bg-[var(--color-bg-secondary,#1a1a1a)]"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Quick Launchpad Grid */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {isAdmin && (
          <Link
            href="/portal/admin"
            className="group flex flex-col justify-between rounded-2xl border border-[var(--color-border,#dde8c0)] bg-[var(--color-bg-card,#ffffff)] p-6 shadow-sm transition-all hover:border-[var(--color-accent,#51731a)] hover:shadow-md dark:border-[var(--color-border,#1e1e1e)] dark:bg-[var(--color-bg-card,#141414)] dark:hover:border-[var(--color-accent,#a3e635)]"
          >
            <div>
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-accent-subtle,#d4f07a)] text-[var(--color-accent,#51731a)] dark:bg-[var(--color-accent-subtle,#1e2e08)] dark:text-[var(--color-accent,#a3e635)]">
                <Users className="h-5 w-5" />
              </div>
              <h2 className="mb-1 text-base font-bold">User Management</h2>
              <p className="text-xs leading-relaxed text-[var(--color-text-muted,#5a6e3a)] dark:text-[var(--color-text-muted,#c8ccd4)]">
                Invite staff, assign roles, and inspect audit logs.
              </p>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-[var(--color-border,#dde8c0)] pt-3 text-xs font-semibold text-[var(--color-accent,#51731a)] dark:border-[var(--color-border,#1e1e1e)] dark:text-[var(--color-accent,#a3e635)]">
              <span>Open Admin Suite</span>
              <span className="transition-transform group-hover:translate-x-1">
                &rarr;
              </span>
            </div>
          </Link>
        )}

        <a
          href={
            process.env.NEXT_PUBLIC_MATTERMOST_URL || "https://team.wefik.in"
          }
          target="_blank"
          rel="noopener noreferrer"
          className="group flex flex-col justify-between rounded-2xl border border-[var(--color-border,#dde8c0)] bg-[var(--color-bg-card,#ffffff)] p-6 shadow-sm transition-all hover:border-[var(--color-accent,#51731a)] hover:shadow-md dark:border-[var(--color-border,#1e1e1e)] dark:bg-[var(--color-bg-card,#141414)] dark:hover:border-[var(--color-accent,#a3e635)]"
        >
          <div>
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
              <MessageSquare className="h-5 w-5" />
            </div>
            <h2 className="mb-1 text-base font-bold">Team Chat</h2>
            <p className="text-xs leading-relaxed text-[var(--color-text-muted,#5a6e3a)] dark:text-[var(--color-text-muted,#c8ccd4)]">
              Open internal team channels and engineering chat.
            </p>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-[var(--color-border,#dde8c0)] pt-3 text-xs font-semibold text-sky-600 dark:border-[var(--color-border,#1e1e1e)] dark:text-sky-400">
            <span>Launch Chat</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </div>
        </a>

        <Link
          href="/studio"
          className="group flex flex-col justify-between rounded-2xl border border-[var(--color-border,#dde8c0)] bg-[var(--color-bg-card,#ffffff)] p-6 shadow-sm transition-all hover:border-[var(--color-accent,#51731a)] hover:shadow-md dark:border-[var(--color-border,#1e1e1e)] dark:bg-[var(--color-bg-card,#141414)] dark:hover:border-[var(--color-accent,#a3e635)]"
        >
          <div>
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
              <FileEdit className="h-5 w-5" />
            </div>
            <h2 className="mb-1 text-base font-bold">Content Studio</h2>
            <p className="text-xs leading-relaxed text-[var(--color-text-muted,#5a6e3a)] dark:text-[var(--color-text-muted,#c8ccd4)]">
              Author and edit case studies and articles in Sanity.
            </p>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-[var(--color-border,#dde8c0)] pt-3 text-xs font-semibold text-purple-600 dark:border-[var(--color-border,#1e1e1e)] dark:text-purple-400">
            <span>Open Studio</span>
            <span className="transition-transform group-hover:translate-x-1">
              &rarr;
            </span>
          </div>
        </Link>
      </div>
    </div>
  );
}
