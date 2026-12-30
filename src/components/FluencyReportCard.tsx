"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp, ShieldCheck } from "lucide-react";
import { SessionReview, TurnMoveType } from "@/types/build";
import { MOVE_META, RUBRIC_AXES } from "@/lib/fluency";

function toneColorVar(tone: "success" | "accent" | "warning" | "danger"): string {
  if (tone === "success") return "var(--success)";
  if (tone === "accent") return "var(--accent)";
  if (tone === "warning") return "var(--warning)";
  return "var(--danger)";
}

export function MoveBadge({ move }: { move: TurnMoveType }) {
  const meta = MOVE_META[move] || MOVE_META.solid;
  return (
    <span
      className="inline-flex items-center gap-1 font-mono text-xs px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--surface-subtle)]"
      style={{ color: toneColorVar(meta.tone) }}
    >
      <strong>{meta.symbol}</strong>
      <span>{meta.label}</span>
    </span>
  );
}

interface FluencyReportCardProps {
  review: SessionReview;
  defaultShowTurns?: boolean;
  compactHeader?: boolean;
}

export function FluencyReportCard({
  review,
  defaultShowTurns = false,
  compactHeader = false,
}: FluencyReportCardProps) {
  const [showTurns, setShowTurns] = useState(defaultShowTurns);

  const scoreColor =
    review.overall >= 4.0
      ? "var(--success)"
      : review.overall >= 2.8
        ? "var(--warning)"
        : "var(--danger)";

  return (
    <div className="space-y-4">
      {!compactHeader && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--fg)]">
              FluencyBench v{review.rubricVersion}
            </span>
            <span className="font-mono text-xs text-[var(--fg-faint)]">
              {review.source === "llm-judge" ? `LLM Judge · ${review.judgeModel}` : review.judgeModel}
            </span>
            {review.redactedCount > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-mono text-[var(--success)]">
                <ShieldCheck className="w-3.5 h-3.5" />
                {review.redactedCount} secret(s) scrubbed
              </span>
            )}
          </div>
          <span
            className="font-mono text-sm font-semibold px-2.5 py-1 rounded border border-[var(--border)] bg-[var(--bg)]"
            style={{ color: scoreColor }}
          >
            {review.overall.toFixed(1)} / 5.0
          </span>
        </div>
      )}

      {/* 5 Axes + Summary Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-2.5 rounded-md bg-[var(--bg)] border border-[var(--border-subtle)] p-4">
          {RUBRIC_AXES.map((ax) => {
            const val = review.axes[ax.key] ?? 0;
            const pct = Math.round((val / 5) * 100);
            const barColor =
              val >= 4.0 ? "var(--success)" : val >= 2.8 ? "var(--warning)" : "var(--danger)";
            return (
              <div key={ax.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--fg)]">
                    {ax.name}{" "}
                    <span className="font-mono text-[var(--fg-faint)] font-normal">
                      ({ax.weight})
                    </span>
                  </span>
                  <span className="font-mono font-semibold tabular-nums">
                    {val.toFixed(1)} / 5.0
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${pct}%`, backgroundColor: barColor }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="rounded-md bg-[var(--bg)] border border-[var(--border-subtle)] p-4 flex flex-col justify-between gap-3">
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded bg-[var(--surface)] border border-[var(--border-subtle)] px-3 py-2">
              <div className="font-mono text-[var(--fg-faint)]">Turns Analyzed</div>
              <div className="font-mono font-semibold text-sm mt-0.5">{review.turnsAnalyzed}</div>
            </div>
            <div className="rounded bg-[var(--surface)] border border-[var(--border-subtle)] px-3 py-2">
              <div className="font-mono text-[var(--fg-faint)]">Loops Broken</div>
              <div className="font-mono font-semibold text-sm mt-0.5">{review.loopsBroken}</div>
            </div>
            <div className="rounded bg-[var(--surface)] border border-[var(--border-subtle)] px-3 py-2">
              <div className="font-mono text-[var(--fg-faint)]">Verification Turns</div>
              <div className="font-mono font-semibold text-sm mt-0.5">
                {review.verificationTurns}
              </div>
            </div>
            <div className="rounded bg-[var(--surface)] border border-[var(--border-subtle)] px-3 py-2">
              <div className="font-mono text-[var(--fg-faint)]">Anti-Gaming Check</div>
              <div
                className="font-mono font-semibold text-xs mt-1"
                style={{
                  color: review.fluffPenaltyApplied ? "var(--warning)" : "var(--success)",
                }}
              >
                {review.fluffPenaltyApplied ? "Fluff penalized" : "Clean signal"}
              </div>
            </div>
          </div>

          {review.evidence.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold">Cited Evidence</div>
              <ul className="space-y-1 text-xs text-[var(--fg-muted)] leading-relaxed list-disc pl-4">
                {review.evidence.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Turn-by-Turn Move Review */}
      {review.turnReview.length > 0 && (
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => setShowTurns((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--fg-muted)] hover:text-[var(--fg)]"
          >
            {showTurns ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>
              {showTurns ? "Hide" : "Inspect"} Turn-by-Turn Move Review ({review.turnReview.length}{" "}
              {review.turnReview.length === 1 ? "turn" : "turns"})
            </span>
          </button>

          {showTurns && (
            <div className="space-y-2">
              {review.turnReview.map((t, idx) => (
                <div
                  key={`${t.turn}-${idx}`}
                  className="rounded-md bg-[var(--bg)] border border-[var(--border-subtle)] p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs text-[var(--fg-faint)]">TURN #{t.turn}</span>
                    <MoveBadge move={t.move} />
                  </div>
                  {t.prompt && (
                    <p className="text-xs font-mono text-[var(--code-fg)] leading-relaxed whitespace-pre-wrap">
                      {t.prompt}
                    </p>
                  )}
                  {t.rationale && (
                    <div className="text-xs text-[var(--fg-muted)] pt-1.5 border-t border-[var(--border-subtle)]">
                      <strong className="text-[var(--fg)]">Review:</strong> {t.rationale}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
