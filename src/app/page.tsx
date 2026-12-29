"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, SlidersHorizontal, Search } from "lucide-react";
import { fetchPublicBuilds } from "@/lib/data";
import { BuildBlueprint, STATUS_OPTIONS } from "@/types/build";
import { BuildCard } from "@/components/BuildCard";

export default function ExplorePage() {
  const [builds, setBuilds] = useState<BuildBlueprint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [queryText, setQueryText] = useState("");
  const [selectedModel, setSelectedModel] = useState("all");
  const [selectedTool, setSelectedTool] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [evalsOnly, setEvalsOnly] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const list = await fetchPublicBuilds();
        if (active) setBuilds(list);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load public builds.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const allModels = useMemo(
    () => Array.from(new Set(builds.flatMap((b) => b.models))).sort(),
    [builds]
  );
  const allTools = useMemo(
    () => Array.from(new Set(builds.flatMap((b) => b.tools))).sort(),
    [builds]
  );

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return builds.filter((b) => {
      const matchesQ =
        !q ||
        b.title.toLowerCase().includes(q) ||
        b.tagline.toLowerCase().includes(q) ||
        b.goal.toLowerCase().includes(q) ||
        b.ownerName.toLowerCase().includes(q) ||
        [...b.models, ...b.tools, ...b.vendors].some((tag) => tag.toLowerCase().includes(q));
      const matchesModel = selectedModel === "all" || b.models.includes(selectedModel);
      const matchesTool = selectedTool === "all" || b.tools.includes(selectedTool);
      const matchesStatus = selectedStatus === "all" || b.status === selectedStatus;
      const matchesEvals = !evalsOnly || b.hasEvals;
      return matchesQ && matchesModel && matchesTool && matchesStatus && matchesEvals;
    });
  }, [builds, queryText, selectedModel, selectedTool, selectedStatus, evalsOnly]);

  const hasFilters =
    Boolean(queryText) ||
    selectedModel !== "all" ||
    selectedTool !== "all" ||
    selectedStatus !== "all" ||
    evalsOnly;

  return (
    <div className="space-y-6">
      {/* Intro Header */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-semibold tracking-tight">
            AI Build Portfolios — Show Your Work
          </h1>
          <p className="text-sm text-[var(--fg-muted)] mt-1.5 leading-relaxed">
            Explore projects documented with the real models, coding agents, vendors, prompts, failure post-mortems, and verification behind them.
          </p>
        </div>
        <Link
          href="/new"
          className="inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm px-4 py-2 rounded-md bg-[var(--primary)] text-[var(--primary-fg)] font-medium hover:opacity-90 transition-opacity shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Document a Build</span>
        </Link>
      </section>

      {/* Search & Filters */}
      {builds.length > 0 && (
        <section className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-3.5 space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[var(--fg-faint)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Search by model, tool, vendor, failure pattern, or builder..."
                className="w-full text-xs sm:text-sm pl-8 pr-3 py-2 rounded-md bg-[var(--bg)] border border-[var(--border)] focus:outline-none focus:border-[var(--fg)]"
              />
            </div>
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className="sm:hidden inline-flex items-center gap-1.5 text-xs px-3 py-2 rounded-md border border-[var(--border)] bg-[var(--bg)]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Filters
            </button>
          </div>

          <div
            className={`${
              mobileFiltersOpen ? "flex" : "hidden"
            } sm:flex flex-wrap items-center gap-3 text-xs pt-0.5`}
          >
            {allModels.length > 0 && (
              <label className="flex items-center gap-1.5 text-[var(--fg-muted)]">
                Model
                <select
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="px-2 py-1 rounded bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] font-mono text-xs"
                >
                  <option value="all">All models</option>
                  {allModels.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {allTools.length > 0 && (
              <label className="flex items-center gap-1.5 text-[var(--fg-muted)]">
                Tool / Agent
                <select
                  value={selectedTool}
                  onChange={(e) => setSelectedTool(e.target.value)}
                  className="px-2 py-1 rounded bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] font-mono text-xs"
                >
                  <option value="all">All tools</option>
                  {allTools.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="flex items-center gap-1.5 text-[var(--fg-muted)]">
              Stage
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="px-2 py-1 rounded bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)] font-mono text-xs"
              >
                <option value="all">All stages</option>
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5 text-[var(--fg)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={evalsOnly}
                onChange={(e) => setEvalsOnly(e.target.checked)}
                className="accent-[var(--primary)]"
              />
              <span>With evals</span>
            </label>

            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setQueryText("");
                  setSelectedModel("all");
                  setSelectedTool("all");
                  setSelectedStatus("all");
                  setEvalsOnly(false);
                }}
                className="text-xs text-[var(--accent)] hover:underline ml-auto"
              >
                Reset filters
              </button>
            )}
          </div>
        </section>
      )}

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="text-xs p-4 rounded-lg border border-[var(--danger)] bg-[var(--surface)] text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-32 rounded-lg border border-[var(--border)] bg-[var(--surface)] animate-pulse"
            />
          ))}
        </div>
      ) : builds.length === 0 ? (
        <section className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-8 sm:p-10 text-center space-y-4">
          <div className="max-w-md mx-auto space-y-2">
            <h2 className="text-base font-semibold">No public builds published yet</h2>
            <p className="text-sm text-[var(--fg-muted)] leading-relaxed">
              Publish your first AI build to create your shareable portfolio page. Add as much or as little context as you want—models, coding agents, vendors, pivotal prompts, and lessons learned.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <Link
              href="/new"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm px-4 py-2 rounded-md bg-[var(--primary)] text-[var(--primary-fg)] font-medium hover:opacity-90"
            >
              <Plus className="w-4 h-4" />
              Publish Your First Build
            </Link>
            <Link
              href="/portfolio"
              className="text-xs sm:text-sm px-4 py-2 rounded-md border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-subtle)]"
            >
              Set Up Your Profile
            </Link>
          </div>
        </section>
      ) : filtered.length === 0 ? (
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-8 text-center text-sm text-[var(--fg-muted)]">
          No published builds match your current filters.
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs font-mono text-[var(--fg-faint)]">
            <span>
              Showing {filtered.length} of {builds.length} public{" "}
              {builds.length === 1 ? "build" : "builds"}
            </span>
          </div>
          {filtered.map((b) => (
            <BuildCard key={b.id} build={b} showAuthor />
          ))}
        </div>
      )}
    </div>
  );
}
