"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Copy, Check, ExternalLink, Pencil, Trash2, Lock, Play } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { deleteBuild, fetchBuildById } from "@/lib/data";
import { BuildBlueprint, computeDocumentationSignal, formatShortDate } from "@/types/build";
import { isSafeHttpUrl, parseVideoEmbed } from "@/lib/media";
import { StatusPill } from "@/components/BuildCard";
import { FluencyReportCard } from "@/components/FluencyReportCard";

export function BuildDetailClient({ id }: { id: string }) {
  const router = useRouter();
  const { user } = useAuth();

  const [build, setBuild] = useState<BuildBlueprint | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activePromptIdx, setActivePromptIdx] = useState(0);
  const [skimMode, setSkimMode] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const doc = await fetchBuildById(id);
        if (active) setBuild(doc);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Could not load this build.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id]);

  function copyWithFeedback(text: string, key: string) {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(text);
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  async function handleDelete() {
    if (!build) return;
    if (!window.confirm(`Delete "${build.title}" permanently?`)) return;
    setDeleting(true);
    try {
      await deleteBuild(build.id);
      router.push(`/u/${build.ownerHandle}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete build.");
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-40 rounded-lg border border-[var(--border)] bg-[var(--surface)] animate-pulse" />
        <div className="h-48 rounded-lg border border-[var(--border)] bg-[var(--surface)] animate-pulse" />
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

  if (!build) {
    return (
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-10 text-center space-y-3">
        <h1 className="text-base font-semibold">Build not found</h1>
        <p className="text-sm text-[var(--fg-muted)]">
          This build may have been deleted or set to private.
        </p>
        <Link
          href="/"
          className="inline-block text-xs px-3 py-2 rounded-md border border-[var(--border)] bg-[var(--bg)]"
        >
          Back to Explore
        </Link>
      </div>
    );
  }

  const isOwner = Boolean(user && user.uid === build.ownerId);
  const signal = computeDocumentationSignal(build);
  const activePrompt = build.prompts[activePromptIdx] || build.prompts[0];
  const hasStack =
    build.models.length > 0 ||
    build.tools.length > 0 ||
    build.vendors.length > 0 ||
    Boolean(build.stackRationale);
  const hasReality = Boolean(build.timeSpent || build.apiSpend || build.scope);
  const hasCover = isSafeHttpUrl(build.coverImageUrl);
  const videoEmbed = parseVideoEmbed(build.videoUrl);

  function handleCopySummary() {
    if (!build) return;
    const lines = [
      `${build.title} (${build.status}) — by ${build.ownerName}`,
      build.tagline ? build.tagline : "",
      build.models.length || build.tools.length || build.vendors.length
        ? `Stack: ${[...build.models, ...build.tools, ...build.vendors].join(", ")}`
        : "",
      build.stackRationale ? `Why: ${build.stackRationale}` : "",
      build.failures[0]
        ? `Key AI Failure Fixed: ${build.failures[0].failure} -> ${build.failures[0].fix}`
        : "",
      build.verification ? `Verification: ${build.verification}` : "",
      typeof window !== "undefined" ? `Blueprint: ${window.location.href}` : "",
    ].filter(Boolean);
    copyWithFeedback(lines.join("\n"), "summary");
  }

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/u/${build.ownerHandle}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{build.ownerName}&apos;s Portfolio</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 text-xs px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={skimMode}
              onChange={(e) => setSkimMode(e.target.checked)}
              className="accent-[var(--primary)]"
            />
            <span className="font-medium">Recruiter Skim Mode</span>
          </label>

          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)]"
          >
            {copiedKey === "summary" ? (
              <>
                <Check className="w-3.5 h-3.5 text-[var(--success)]" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy Summary
              </>
            )}
          </button>

          {isOwner && (
            <>
              <Link
                href={`/build/${build.id}/edit`}
                className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)]"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit
              </Link>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] hover:text-[var(--danger)]"
                title="Delete build"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Header Block */}
      <section className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <StatusPill status={build.status} />
              {!build.isPublic && (
                <span className="inline-flex items-center gap-1 text-xs font-mono px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)]">
                  <Lock className="w-3 h-3" /> Private Draft
                </span>
              )}
              {build.category && (
                <span className="text-xs font-mono text-[var(--fg-faint)]">{build.category}</span>
              )}
              <span className="text-xs font-mono text-[var(--fg-faint)]">
                · {signal.filled}/{signal.total} context sections
              </span>
              {build.createdAt && (
                <span className="text-xs text-[var(--fg-faint)]">
                  · {formatShortDate(build.createdAt)}
                </span>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">{build.title}</h1>
            {build.tagline && (
              <p className="text-sm text-[var(--fg-muted)] mt-1.5 leading-relaxed">
                {build.tagline}
              </p>
            )}
          </div>

          {(build.liveUrl || build.repoUrl || (videoEmbed && videoEmbed.provider === "link")) && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {build.liveUrl && (
                <a
                  href={build.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-[var(--primary)] text-[var(--primary-fg)] font-medium hover:opacity-90"
                >
                  Live Demo <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {videoEmbed && videoEmbed.provider === "link" && (
                <a
                  href={videoEmbed.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-subtle)]"
                >
                  <Play className="w-3 h-3" /> Watch Video
                </a>
              )}
              {build.repoUrl && (
                <a
                  href={build.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-subtle)] font-mono"
                >
                  Repo <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}
        </div>

        {hasReality && (
          <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            {build.timeSpent && (
              <div className="rounded-md bg-[var(--bg)] border border-[var(--border-subtle)] px-3 py-2">
                <div className="font-mono text-[var(--fg-faint)] uppercase">Time Invested</div>
                <div className="font-mono font-semibold text-sm mt-0.5">{build.timeSpent}</div>
              </div>
            )}
            {build.apiSpend && (
              <div className="rounded-md bg-[var(--bg)] border border-[var(--border-subtle)] px-3 py-2">
                <div className="font-mono text-[var(--fg-faint)] uppercase">API / Infra Cost</div>
                <div className="font-mono font-semibold text-sm mt-0.5">{build.apiSpend}</div>
              </div>
            )}
            {build.scope && (
              <div className="rounded-md bg-[var(--bg)] border border-[var(--border-subtle)] px-3 py-2">
                <div className="font-mono text-[var(--fg-faint)] uppercase">Scope & Usage</div>
                <div className="font-mono font-semibold text-sm mt-0.5">{build.scope}</div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Optional Visual Preview: Embedded Demo Video and/or Cover Screenshot */}
      {(videoEmbed?.embedUrl || hasCover) && (
        <section
          className={`bg-[var(--surface)] border border-[var(--border)] rounded-lg p-4 sm:p-5 space-y-4 ${
            skimMode ? "skim-dim" : ""
          }`}
        >
          {videoEmbed?.embedUrl && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono uppercase tracking-wider text-[var(--fg-faint)]">
                  Demo Walkthrough ({videoEmbed.provider})
                </span>
                <a
                  href={videoEmbed.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--fg-muted)] hover:text-[var(--fg)] inline-flex items-center gap-1"
                >
                  Open original <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="relative w-full aspect-video rounded-md overflow-hidden border border-[var(--border)] bg-black">
                <iframe
                  src={videoEmbed.embedUrl}
                  title={`${build.title} demo video`}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </div>
          )}

          {hasCover && (
            <div className="space-y-2">
              <div className="font-mono text-xs uppercase tracking-wider text-[var(--fg-faint)]">
                Screenshot
              </div>
              <div className="rounded-md overflow-hidden border border-[var(--border)] bg-[var(--bg)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={build.coverImageUrl}
                  alt={`${build.title} screenshot`}
                  className="w-full max-h-[480px] object-contain mx-auto"
                />
              </div>
            </div>
          )}
        </section>
      )}

      {/* 01 · Problem & Goal */}
      {build.goal && (
        <section
          className={`bg-[var(--surface)] border border-[var(--border)] rounded-lg p-5 ${
            skimMode ? "skim-dim" : ""
          }`}
        >
          <h2 className="text-xs font-mono uppercase tracking-wider text-[var(--fg-faint)] mb-2">
            01 · Problem & Goal
          </h2>
          <p className="text-sm leading-relaxed whitespace-pre-wrap">{build.goal}</p>
        </section>
      )}

      {/* 02 · AI Stack, Tools & Vendors */}
      {hasStack && (
        <section
          className={`bg-[var(--surface)] border border-[var(--border)] rounded-lg p-5 ${
            skimMode ? "skim-highlight" : ""
          }`}
        >
          <h2 className="text-xs font-mono uppercase tracking-wider text-[var(--fg-faint)] mb-3">
            02 · AI Stack, Tools & Vendors
          </h2>

          {(build.models.length > 0 || build.tools.length > 0 || build.vendors.length > 0) && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-4 border-b border-[var(--border-subtle)] text-xs">
              <div>
                <div className="font-mono text-[var(--fg-faint)] mb-2">Models</div>
                <div className="flex flex-wrap gap-1.5">
                  {build.models.length ? (
                    build.models.map((m) => (
                      <span
                        key={m}
                        className="font-mono px-2 py-1 rounded bg-[var(--bg)] border border-[var(--border)]"
                      >
                        {m}
                      </span>
                    ))
                  ) : (
                    <span className="text-[var(--fg-faint)]">—</span>
                  )}
                </div>
              </div>
              <div>
                <div className="font-mono text-[var(--fg-faint)] mb-2">Agents & Tooling</div>
                <div className="flex flex-wrap gap-1.5">
                  {build.tools.length ? (
                    build.tools.map((t) => (
                      <span
                        key={t}
                        className="font-mono px-2 py-1 rounded bg-[var(--surface-subtle)]"
                      >
                        {t}
                      </span>
                    ))
                  ) : (
                    <span className="text-[var(--fg-faint)]">—</span>
                  )}
                </div>
              </div>
              <div>
                <div className="font-mono text-[var(--fg-faint)] mb-2">Vendors & Infra</div>
                <div className="flex flex-wrap gap-1.5">
                  {build.vendors.length ? (
                    build.vendors.map((v) => (
                      <span
                        key={v}
                        className="font-mono px-2 py-1 rounded bg-[var(--bg)] border border-[var(--border-subtle)] text-[var(--fg-muted)]"
                      >
                        {v}
                      </span>
                    ))
                  ) : (
                    <span className="text-[var(--fg-faint)]">—</span>
                  )}
                </div>
              </div>
            </div>
          )}

          {build.stackRationale && (
            <div className="mt-4">
              <div className="text-xs font-semibold mb-1">Why this combination?</div>
              <p className="text-sm text-[var(--fg-muted)] leading-relaxed whitespace-pre-wrap">
                {build.stackRationale}
              </p>
            </div>
          )}
        </section>
      )}

      {/* 03 · Key Prompts & Context Engineering */}
      {build.prompts.length > 0 && activePrompt && (
        <section
          className={`bg-[var(--surface)] border border-[var(--border)] rounded-lg overflow-hidden ${
            skimMode ? "skim-dim" : ""
          }`}
        >
          <div className="px-5 pt-4 pb-3 border-b border-[var(--border-subtle)]">
            <h2 className="text-xs font-mono uppercase tracking-wider text-[var(--fg-faint)]">
              03 · Key Prompts & Context Engineering
            </h2>
          </div>

          <div className="px-5 bg-[var(--bg)] border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 overflow-x-auto">
            <div className="flex items-center gap-4 whitespace-nowrap">
              {build.prompts.map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActivePromptIdx(idx)}
                  className={`py-2.5 text-xs border-b-2 transition-colors ${
                    idx === activePromptIdx
                      ? "border-[var(--primary)] text-[var(--fg)] font-semibold"
                      : "border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]"
                  }`}
                >
                  {p.label || p.file || `Prompt #${idx + 1}`}
                </button>
              ))}
            </div>
            {activePrompt.content && (
              <button
                type="button"
                onClick={() => copyWithFeedback(activePrompt.content, "prompt")}
                className="text-xs font-mono px-2 py-1 rounded border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] shrink-0"
              >
                {copiedKey === "prompt" ? "Copied" : "Copy"}
              </button>
            )}
          </div>

          <div className="p-5 space-y-3">
            {(activePrompt.file || activePrompt.why) && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                {activePrompt.file && (
                  <span className="font-mono text-[var(--fg-faint)]">{activePrompt.file}</span>
                )}
                {activePrompt.why && (
                  <span className="text-[var(--fg-muted)]">
                    <strong className="text-[var(--fg)]">Why it mattered:</strong>{" "}
                    {activePrompt.why}
                  </span>
                )}
              </div>
            )}
            {activePrompt.content && (
              <pre className="code-scroll overflow-x-auto rounded-md bg-[var(--code-bg)] border border-[var(--border)] p-4 text-xs font-mono leading-relaxed text-[var(--code-fg)] whitespace-pre-wrap">
                {activePrompt.content}
              </pre>
            )}
          </div>
        </section>
      )}

      {/* 04 · Where AI Failed & How I Fixed It */}
      {build.failures.length > 0 && (
        <section
          className={`bg-[var(--surface)] border border-[var(--border)] rounded-lg p-5 ${
            skimMode ? "skim-highlight" : ""
          }`}
        >
          <h2 className="text-xs font-mono uppercase tracking-wider text-[var(--fg-faint)] mb-3">
            04 · Human-in-the-Loop: Where AI Failed & How It Was Fixed
          </h2>

          <div className="space-y-3">
            {build.failures.map((f, idx) => (
              <div
                key={idx}
                className="rounded-md bg-[var(--bg)] border border-[var(--border-subtle)] p-4 space-y-2"
              >
                {f.failure && (
                  <div className="text-sm font-semibold">
                    <span className="font-mono text-xs text-[var(--danger)] mr-2">
                      ISSUE #{idx + 1}
                    </span>
                    {f.failure}
                  </div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs leading-relaxed pt-1">
                  {f.diagnosis && (
                    <div>
                      <div className="font-mono uppercase text-[var(--fg-faint)] mb-1">
                        Diagnosis
                      </div>
                      <p className="text-[var(--fg-muted)] whitespace-pre-wrap">{f.diagnosis}</p>
                    </div>
                  )}
                  {f.fix && (
                    <div>
                      <div className="font-mono uppercase text-[var(--success)] mb-1">
                        Engineering Fix
                      </div>
                      <p className="text-[var(--fg)] whitespace-pre-wrap">{f.fix}</p>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 05 · Verification & Evals */}
      {(build.verification || build.hasEvals) && (
        <section
          className={`bg-[var(--surface)] border border-[var(--border)] rounded-lg p-5 ${
            skimMode ? "skim-highlight" : ""
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <h2 className="text-xs font-mono uppercase tracking-wider text-[var(--fg-faint)]">
              05 · Testing, Verification & Evals
            </h2>
            {build.hasEvals && (
              <span className="text-xs font-mono text-[var(--success)]">
                Automated Evals Included
              </span>
            )}
          </div>
          {build.verification && (
            <p className="text-sm leading-relaxed whitespace-pre-wrap">{build.verification}</p>
          )}
        </section>
      )}

      {/* 06 · AI Session Review (FluencyBench v0.1) */}
      {build.sessionReview && (
        <section
          className={`bg-[var(--surface)] border border-[var(--border)] rounded-lg p-5 space-y-3 ${
            skimMode ? "skim-highlight" : ""
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-mono uppercase tracking-wider text-[var(--fg-faint)]">
              06 · AI Session Review (FluencyBench)
            </h2>
            <Link
              href="/benchmark"
              className="text-xs font-mono text-[var(--fg-muted)] hover:text-[var(--fg)] underline underline-offset-4"
            >
              View open rubric
            </Link>
          </div>
          <FluencyReportCard review={build.sessionReview} />
        </section>
      )}

      {/* Minimal-context hint for owner only */}
      {isOwner && signal.filled < 5 && (
        <div className="rounded-lg border border-dashed border-[var(--border)] p-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--fg-muted)]">
          <span>
            You&apos;ve documented {signal.filled} of 5 optional AI context sections. Adding prompts, failures fixed, or evals makes your portfolio stand out to hiring managers.
          </span>
          <Link
            href={`/build/${build.id}/edit`}
            className="font-medium text-[var(--fg)] underline underline-offset-4"
          >
            Add more context
          </Link>
        </div>
      )}
    </div>
  );
}
