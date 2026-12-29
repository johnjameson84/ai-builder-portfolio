"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { fetchBuildById } from "@/lib/data";
import { BuildBlueprint } from "@/types/build";
import { BuildEditor } from "@/components/BuildEditor";

export default function EditBuildPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user, loading: authLoading } = useAuth();
  const [build, setBuild] = useState<BuildBlueprint | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const doc = await fetchBuildById(id);
        if (active) setBuild(doc);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Could not load build.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading || authLoading) {
    return <div className="py-16 text-center text-sm font-mono text-[var(--fg-muted)]">Loading...</div>;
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

  if (!build || !user || user.uid !== build.ownerId) {
    return (
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-8 text-center space-y-3">
        <h1 className="text-base font-semibold">You can&apos;t edit this build</h1>
        <p className="text-sm text-[var(--fg-muted)]">
          Sign in with the account that created this build to make changes.
        </p>
        <Link
          href={`/build/${id}`}
          className="inline-block text-xs px-3 py-2 rounded-md border border-[var(--border)] bg-[var(--bg)]"
        >
          Back to Build
        </Link>
      </div>
    );
  }

  return <BuildEditor existing={build} />;
}
