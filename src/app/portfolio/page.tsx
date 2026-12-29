"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";

export default function PortfolioRedirectPage() {
  const router = useRouter();
  const { user, profile, loading, signIn } = useAuth();

  useEffect(() => {
    if (!loading && user && profile) {
      router.replace(`/u/${profile.handle}`);
    }
  }, [loading, user, profile, router]);

  if (loading || (user && profile)) {
    return (
      <div className="py-16 text-center text-sm text-[var(--fg-muted)] font-mono">
        Loading your portfolio...
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto bg-[var(--surface)] border border-[var(--border)] rounded-lg p-8 text-center space-y-4 mt-8">
      <h1 className="text-lg font-semibold tracking-tight">Claim Your AI Builder Portfolio</h1>
      <p className="text-sm text-[var(--fg-muted)] leading-relaxed">
        Sign in with Google to get your own shareable portfolio URL, publish AI build blueprints, and manage private drafts.
      </p>
      <button
        type="button"
        onClick={() => void signIn()}
        className="text-sm px-4 py-2 rounded-md bg-[var(--primary)] text-[var(--primary-fg)] font-medium hover:opacity-90"
      >
        Sign in with Google
      </button>
    </div>
  );
}
