"use client";

import React from "react";
import Link from "next/link";
import { Lock, Play } from "lucide-react";
import {
  BuildBlueprint,
  computeDocumentationSignal,
  formatShortDate,
} from "@/types/build";
import { isSafeHttpUrl, parseVideoEmbed } from "@/lib/media";

interface BuildCardProps {
  build: BuildBlueprint;
  showAuthor?: boolean;
}

export function StatusPill({ status }: { status: BuildBlueprint["status"] }) {
  const styles: Record<BuildBlueprint["status"], string> = {
    Production: "text-[var(--success)]",
    "Internal Tool": "text-[var(--accent)]",
    Prototype: "text-[var(--warning)]",
    Experiment: "text-[var(--fg-muted)]",
  };
  const symbols: Record<BuildBlueprint["status"], string> = {
    Production: "●",
    "Internal Tool": "◆",
    Prototype: "○",
    Experiment: "◇",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-mono px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--surface-subtle)] ${styles[status]}`}
    >
      <span>{symbols[status]}</span>
      <span>{status}</span>
    </span>
  );
}

export function BuildCard({ build, showAuthor = false }: BuildCardProps) {
  const signal = computeDocumentationSignal(build);
  const firstFailure = build.failures[0];
  const hasStack = build.models.length > 0 || build.tools.length > 0 || build.vendors.length > 0;
  const hasCover = isSafeHttpUrl(build.coverImageUrl);
  const hasVideo = Boolean(parseVideoEmbed(build.videoUrl));

  return (
    <Link
      href={`/build/${build.id}`}
      className="block group bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--fg-muted)] rounded-lg p-4 sm:p-5 transition-colors"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          {hasCover && (
            <div className="hidden sm:block w-28 h-18 rounded-md overflow-hidden border border-[var(--border)] bg-[var(--bg)] shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={build.coverImageUrl}
                alt={`${build.title} preview`}
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold tracking-tight text-[var(--fg)] group-hover:text-[var(--accent)] transition-colors">
                {build.title}
              </h3>
              <StatusPill status={build.status} />
              {!build.isPublic && (
                <span className="inline-flex items-center gap-1 text-xs font-mono px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)]">
                  <Lock className="w-3 h-3" />
                  Draft
                </span>
              )}
              {build.hasEvals && (
                <span className="text-xs font-mono px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--fg)]">
                  Evals
                </span>
              )}
              {build.sessionReview && (
                <span className="text-xs font-mono px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg)] text-[var(--accent)]">
                  Fluency {build.sessionReview.overall.toFixed(1)}/5
                </span>
              )}
              {hasVideo && (
                <span className="inline-flex items-center gap-1 text-xs font-mono px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)]">
                  <Play className="w-3 h-3" />
                  Demo
                </span>
              )}
            </div>

            {showAuthor && (
              <div className="text-xs text-[var(--fg-muted)] mt-1">
                by <span className="text-[var(--fg)] font-medium">{build.ownerName}</span>
                {build.ownerRole ? ` · ${build.ownerRole}` : ""}
                {build.createdAt ? ` · ${formatShortDate(build.createdAt)}` : ""}
              </div>
            )}

            {(build.tagline || build.goal) && (
              <p className="text-sm text-[var(--fg-muted)] mt-1.5 leading-relaxed line-clamp-2">
                {build.tagline || build.goal}
              </p>
            )}
          </div>
        </div>

        <div className="flex sm:flex-col items-center sm:items-end gap-2 sm:gap-1 shrink-0 font-mono text-xs text-[var(--fg-muted)]">
          <span
            className={`px-2 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg)] ${
              signal.filled >= 4 ? "text-[var(--success)]" : "text-[var(--fg-muted)]"
            }`}
            title="Optional AI context sections documented"
          >
            {signal.filled}/{signal.total} context
          </span>
          {build.timeSpent && <span>{build.timeSpent}</span>}
        </div>
      </div>

      {/* Stack Tags */}
      {hasStack && (
        <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-mono text-[var(--fg-faint)] mr-1">Stack:</span>
          {build.models.map((m) => (
            <span
              key={`m-${m}`}
              className="font-mono px-2 py-0.5 rounded bg-[var(--bg)] border border-[var(--border)] text-[var(--fg)]"
            >
              {m}
            </span>
          ))}
          {build.tools.map((t) => (
            <span
              key={`t-${t}`}
              className="font-mono px-2 py-0.5 rounded bg-[var(--surface-subtle)] text-[var(--fg)]"
            >
              {t}
            </span>
          ))}
          {build.vendors.slice(0, 4).map((v) => (
            <span
              key={`v-${v}`}
              className="font-mono px-2 py-0.5 rounded bg-[var(--bg)] border border-[var(--border-subtle)] text-[var(--fg-muted)]"
            >
              {v}
            </span>
          ))}
        </div>
      )}

      {/* Optional Competence Signal Previews */}
      {(build.prompts.length > 0 || firstFailure) && (
        <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
          {build.prompts.length > 0 && (
            <div className="rounded-md bg-[var(--bg)] border border-[var(--border-subtle)] px-3 py-2">
              <div className="font-mono text-[var(--fg-faint)] mb-0.5">
                Prompts & Context ({build.prompts.length})
              </div>
              <div className="text-[var(--fg)] truncate">
                {build.prompts.map((p) => p.label || p.file || "Prompt excerpt").join(" · ")}
              </div>
            </div>
          )}
          {firstFailure && (
            <div className="rounded-md bg-[var(--bg)] border border-[var(--border-subtle)] px-3 py-2">
              <div className="font-mono text-[var(--fg-faint)] mb-0.5">AI Failure Fixed</div>
              <div className="text-[var(--fg)] truncate">
                {firstFailure.failure || firstFailure.fix}
              </div>
            </div>
          )}
        </div>
      )}
    </Link>
  );
}
