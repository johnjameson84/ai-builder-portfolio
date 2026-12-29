"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, Check, Plus, Pencil, ExternalLink } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { fetchMyBuilds, fetchProfileByHandle, fetchPublicBuilds } from "@/lib/data";
import { BuildBlueprint, BuilderProfile } from "@/types/build";
import { BuildCard } from "@/components/BuildCard";
import { ProfileEditModal } from "@/components/ProfileEditModal";

export function ProfileClient({ handle }: { handle: string }) {
  const router = useRouter();
  const { user, profile: myProfile, setProfileState } = useAuth();

  const [profile, setProfile] = useState<BuilderProfile | null>(null);
  const [builds, setBuilds] = useState<BuildBlueprint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);

  const isOwner = Boolean(user && profile && user.uid === profile.uid);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        let resolvedProfile: BuilderProfile | null = null;
        if (myProfile && myProfile.handle.toLowerCase() === handle.toLowerCase()) {
          resolvedProfile = myProfile;
        } else {
          resolvedProfile = await fetchProfileByHandle(handle);
        }

        if (!active) return;
        setProfile(resolvedProfile);

        if (!resolvedProfile) {
          setBuilds([]);
          setLoading(false);
          return;
        }

        const viewingOwn = Boolean(user && user.uid === resolvedProfile.uid);
        if (viewingOwn && user) {
          const ownBuilds = await fetchMyBuilds(user.uid);
          if (active) setBuilds(ownBuilds);
        } else {
          const publicBuilds = await fetchPublicBuilds();
          if (active) {
            setBuilds(publicBuilds.filter((b) => b.ownerId === resolvedProfile!.uid));
          }
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load profile.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [handle, myProfile, user]);

  const uniqueModels = useMemo(
    () => Array.from(new Set(builds.flatMap((b) => b.models))),
    [builds]
  );
  const uniqueTools = useMemo(
    () => Array.from(new Set(builds.flatMap((b) => b.tools))),
    [builds]
  );
  const evalCount = useMemo(() => builds.filter((b) => b.hasEvals).length, [builds]);

  function copyWithToast(text: string, label: string) {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(text);
    }
    setCopiedLabel(label);
    setTimeout(() => setCopiedLabel(null), 2000);
  }

  function handleCopyRecruiterBrief() {
    if (!profile) return;
    const url = typeof window !== "undefined" ? window.location.href : "";
    const publicList = builds.filter((b) => b.isPublic);
    const brief = [
      `${profile.displayName}${profile.role ? ` — ${profile.role}` : ""}`,
      `AI Portfolio: ${url}`,
      publicList.length
        ? `Builds (${publicList.length}): ${publicList
            .map((b) => {
              const stack = [...b.models, ...b.tools].slice(0, 4).join(", ");
              return stack ? `${b.title} (${stack})` : b.title;
            })
            .join(" | ")}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");
    copyWithToast(brief, "brief");
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-44 rounded-lg border border-[var(--border)] bg-[var(--surface)] animate-pulse" />
        <div className="h-32 rounded-lg border border-[var(--border)] bg-[var(--surface)] animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="text-xs p-4 rounded-lg border border-[var(--danger)] bg-[var(--surface)] text-[var(--danger)]"
      >
        {error}
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-10 text-center space-y-3">
        <h1 className="text-base font-semibold">Portfolio not found</h1>
        <p className="text-sm text-[var(--fg-muted)]">
          No public profile exists at <span className="font-mono">/u/{handle}</span>.
        </p>
        <Link
          href="/"
          className="inline-block text-xs px-3 py-2 rounded-md border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-subtle)]"
        >
          Back to Explore
        </Link>
      </div>
    );
  }

  const initials = profile.displayName
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="space-y-6">
      {/* Profile Card */}
      <section className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div className="w-12 h-12 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)] flex items-center justify-center font-mono font-semibold text-base shrink-0">
              {initials || "B"}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <h1 className="text-xl font-semibold tracking-tight">{profile.displayName}</h1>
                <span className="font-mono text-xs text-[var(--fg-faint)]">@{profile.handle}</span>
              </div>
              {profile.role && <p className="text-sm mt-0.5">{profile.role}</p>}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-xs text-[var(--fg-muted)]">
                {profile.location && <span>{profile.location}</span>}
                {profile.openToWork && (
                  <span className="text-[var(--success)] font-medium">
                    ● {profile.availability || "Open to roles & collaborations"}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyRecruiterBrief}
              className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-[var(--primary)] text-[var(--primary-fg)] font-medium hover:opacity-90"
            >
              {copiedLabel === "brief" ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Copied Brief
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Recruiter Brief
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                copyWithToast(typeof window !== "undefined" ? window.location.href : "", "link")
              }
              className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-subtle)] font-mono"
            >
              {copiedLabel === "link" ? "Copied URL" : "Share Link"}
            </button>

            {isOwner && (
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-subtle)]"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit Profile
              </button>
            )}
          </div>
        </div>

        {profile.bio && (
          <p className="text-sm text-[var(--fg-muted)] mt-4 leading-relaxed max-w-3xl">
            {profile.bio}
          </p>
        )}

        {(profile.githubUrl || profile.linkedinUrl || profile.websiteUrl) && (
          <div className="flex flex-wrap items-center gap-3 mt-3 text-xs">
            {profile.githubUrl && (
              <a
                href={profile.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[var(--fg-muted)] hover:text-[var(--fg)] underline underline-offset-4"
              >
                GitHub <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {profile.linkedinUrl && (
              <a
                href={profile.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[var(--fg-muted)] hover:text-[var(--fg)] underline underline-offset-4"
              >
                LinkedIn <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {profile.websiteUrl && (
              <a
                href={profile.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[var(--fg-muted)] hover:text-[var(--fg)] underline underline-offset-4"
              >
                Website <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        )}

        {/* AI Fluency Spec Strip */}
        <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <div className="text-[var(--fg-faint)] uppercase tracking-wider font-mono mb-1">
              Builds
            </div>
            <div className="font-mono font-semibold text-sm">
              {builds.length}{" "}
              {evalCount > 0 && (
                <span className="text-[var(--fg-muted)] font-normal">({evalCount} w/ evals)</span>
              )}
            </div>
          </div>
          <div>
            <div className="text-[var(--fg-faint)] uppercase tracking-wider font-mono mb-1">
              Primary Models
            </div>
            <div className="font-medium truncate">
              {uniqueModels.length ? uniqueModels.slice(0, 2).join(", ") : "—"}
            </div>
          </div>
          <div>
            <div className="text-[var(--fg-faint)] uppercase tracking-wider font-mono mb-1">
              Core AI Tooling
            </div>
            <div className="font-medium truncate">
              {uniqueTools.length ? uniqueTools.slice(0, 3).join(", ") : "—"}
            </div>
          </div>
          <div>
            <div className="text-[var(--fg-faint)] uppercase tracking-wider font-mono mb-1">
              Profile URL
            </div>
            <div className="font-mono text-[var(--fg-muted)] truncate">/u/{profile.handle}</div>
          </div>
        </div>
      </section>

      {/* Builds List Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">AI Build Blueprints</h2>
          <p className="text-xs text-[var(--fg-muted)]">
            Open any build to inspect its stack rationale, prompts, failure fixes, and verification.
          </p>
        </div>
        {isOwner && (
          <Link
            href="/new"
            className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            New Build
          </Link>
        )}
      </div>

      {builds.length === 0 ? (
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-8 text-center space-y-3">
          <p className="text-sm text-[var(--fg-muted)]">
            {isOwner
              ? "You haven't documented any AI builds yet."
              : "No public builds posted on this portfolio yet."}
          </p>
          {isOwner && (
            <Link
              href="/new"
              className="inline-flex items-center gap-1.5 text-xs px-4 py-2 rounded-md bg-[var(--primary)] text-[var(--primary-fg)] font-medium hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              Document Your First Build
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {builds.map((b) => (
            <BuildCard key={b.id} build={b} />
          ))}
        </div>
      )}

      {editOpen && (
        <ProfileEditModal
          profile={profile}
          onClose={() => setEditOpen(false)}
          onSaved={(updated) => {
            setProfile(updated);
            setProfileState(updated);
            setEditOpen(false);
            if (updated.handle !== handle) {
              router.replace(`/u/${updated.handle}`);
            } else {
              // Refresh displayed builds so updated attribution reflects immediately
              setBuilds((prev) =>
                prev.map((b) => ({
                  ...b,
                  ownerHandle: updated.handle,
                  ownerName: updated.displayName,
                  ownerRole: updated.role,
                }))
              );
            }
          }}
        />
      )}
    </div>
  );
}
