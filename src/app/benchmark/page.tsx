"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Check, ArrowRight, ShieldCheck } from "lucide-react";
import {
  analyzeTranscriptLocal,
  CALIBRATION_EXAMPLES,
  FIRST_BUILD_STARTER_TEMPLATE,
  MOVE_META,
  parseJudgeJson,
  RUBRIC_AXES,
} from "@/lib/fluency";
import { FluencyReportCard, MoveBadge } from "@/components/FluencyReportCard";
import { SessionReview, TurnMoveType } from "@/types/build";

type TabId = "sandbox" | "calibration" | "rubric";

export default function BenchmarkPage() {
  const router = useRouter();
  const [tab, setTab] = useState<TabId>("sandbox");
  const [selectedCal, setSelectedCal] = useState<string>("sharp");

  const [rawLog, setRawLog] = useState(FIRST_BUILD_STARTER_TEMPLATE.sampleRawLog);
  const [localResult, setLocalResult] = useState(() =>
    analyzeTranscriptLocal(FIRST_BUILD_STARTER_TEMPLATE.sampleRawLog)
  );
  const [activeReview, setActiveReview] = useState<SessionReview | null>(
    () => analyzeTranscriptLocal(FIRST_BUILD_STARTER_TEMPLATE.sampleRawLog)?.review || null
  );
  const [judgeJson, setJudgeJson] = useState("");
  const [judgeModel, setJudgeModel] = useState("Claude 3.7 Sonnet");
  const [judgeError, setJudgeError] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  function handleAnalyze() {
    setJudgeError(null);
    const res = analyzeTranscriptLocal(rawLog);
    setLocalResult(res);
    setActiveReview(res?.review || null);
  }

  function handleImportJudgeJson() {
    setJudgeError(null);
    try {
      const parsed = parseJudgeJson(
        judgeJson,
        judgeModel,
        localResult?.review.turnReview || [],
        localResult?.scrub.total || 0
      );
      setActiveReview(parsed);
    } catch (err) {
      setJudgeError(
        err instanceof Error ? err.message : "Invalid JSON format from LLM judge."
      );
    }
  }

  function handleAttachToNewBuild() {
    if (!activeReview) return;
    try {
      window.sessionStorage.setItem("fluencybench_draft", JSON.stringify(activeReview));
    } catch {
      // Ignore storage limits
    }
    router.push("/new?from=benchmark");
  }

  function handleCopyJudgePrompt() {
    if (!localResult?.judgePrompt) return;
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(localResult.judgePrompt);
    }
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 1800);
  }

  const calExample =
    CALIBRATION_EXAMPLES.find((c) => c.id === selectedCal) || CALIBRATION_EXAMPLES[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-mono text-xs px-2 py-0.5 rounded bg-[var(--surface-subtle)] border border-[var(--border)] text-[var(--fg-muted)]">
              FluencyBench v0.1
            </span>
            <span className="text-xs text-[var(--fg-faint)]">Open Human–AI Collaboration Rubric</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            AI Session Game Review
          </h1>
          <p className="text-sm text-[var(--fg-muted)] mt-1.5 leading-relaxed">
            Evaluate how effectively a human directs AI across a real multi-turn build—like Chess Game Review for prompt trajectories. Scrubs secrets locally in your browser and attaches directly to any portfolio build.
          </p>
        </div>
      </section>

      {/* Sub-tabs */}
      <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] overflow-x-auto whitespace-nowrap">
        {[
          { id: "sandbox" as const, label: "Analyze a Session Log" },
          { id: "calibration" as const, label: "Calibration Examples (3)" },
          { id: "rubric" as const, label: "Open Rubric Spec" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-2.5 text-xs sm:text-sm border-b-2 transition-colors ${
              tab === t.id
                ? "border-[var(--primary)] text-[var(--fg)] font-semibold"
                : "border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Interactive Sandbox */}
      {tab === "sandbox" && (
        <div className="space-y-5">
          <section className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-mono uppercase tracking-wider text-[var(--fg-faint)]">
                Paste Multi-Turn Prompt History (Blank Line Between Turns)
              </label>
              <button
                type="button"
                onClick={handleAnalyze}
                className="text-xs px-3.5 py-1.5 rounded-md bg-[var(--primary)] text-[var(--primary-fg)] font-medium hover:opacity-90"
              >
                Scrub Secrets &amp; Evaluate
              </button>
            </div>

            <textarea
              rows={7}
              value={rawLog}
              onChange={(e) => setRawLog(e.target.value)}
              placeholder="Paste your user prompts from Claude, Cursor, Antigravity, ChatGPT, or Gemini..."
              className="w-full text-xs font-mono p-3 rounded-md bg-[var(--bg)] border border-[var(--border)] focus:outline-none focus:border-[var(--fg)]"
            />

            {localResult && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)] text-xs">
                <div className="inline-flex items-center gap-1.5 text-[var(--fg-muted)]">
                  <ShieldCheck className="w-4 h-4 text-[var(--success)] shrink-0" />
                  <span>
                    {localResult.scrub.total > 0
                      ? `Scrubbed ${localResult.scrub.total} sensitive item(s) locally (${localResult.scrub.counts.keys} API keys, ${localResult.scrub.counts.tokens} tokens, ${localResult.scrub.counts.envs} env secrets, ${localResult.scrub.counts.emails} emails).`
                      : "Client-side scrubber active: no API keys, tokens, or emails detected."}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyJudgePrompt}
                    className="inline-flex items-center gap-1.5 font-mono px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-subtle)]"
                  >
                    {copiedPrompt ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[var(--success)]" />
                        Copied Judge Prompt
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy Calibrated LLM-Judge Prompt
                      </>
                    )}
                  </button>
                  {activeReview && (
                    <button
                      type="button"
                      onClick={handleAttachToNewBuild}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[var(--primary)] text-[var(--primary-fg)] font-medium hover:opacity-90"
                    >
                      <span>Attach to New Build</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Optional Paste-in Semantic LLM Judge JSON */}
          <details className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-4 text-xs">
            <summary className="cursor-pointer font-medium text-[var(--fg)] select-none">
              Optional: Upgrade to Semantic LLM-Judge Report (paste JSON output from any model)
            </summary>
            <div className="mt-3 space-y-3 pt-3 border-t border-[var(--border-subtle)]">
              <p className="text-[var(--fg-muted)] leading-relaxed">
                Click <strong>Copy Calibrated LLM-Judge Prompt</strong> above, run it in Claude, Gemini, or ChatGPT, then paste the returned JSON below to upgrade from local heuristic scoring to a full semantic review.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <label className="text-[var(--fg-muted)]">Judge Model:</label>
                <input
                  type="text"
                  maxLength={60}
                  value={judgeModel}
                  onChange={(e) => setJudgeModel(e.target.value)}
                  className="font-mono text-xs px-2.5 py-1.5 rounded-md bg-[var(--bg)] border border-[var(--border)]"
                />
              </div>
              <textarea
                rows={5}
                value={judgeJson}
                onChange={(e) => setJudgeJson(e.target.value)}
                placeholder='{"rubricVersion":"0.1","overall":4.5,"axes":{...},"evidence":[...],"turnReview":[...]}'
                className="w-full font-mono text-xs p-3 rounded-md bg-[var(--bg)] border border-[var(--border)]"
              />
              {judgeError && <div className="text-[var(--danger)]">{judgeError}</div>}
              <button
                type="button"
                onClick={handleImportJudgeJson}
                className="px-3 py-1.5 rounded-md bg-[var(--primary)] text-[var(--primary-fg)] font-medium hover:opacity-90"
              >
                Apply LLM-Judge JSON
              </button>
            </div>
          </details>

          {/* Report Preview */}
          {activeReview && (
            <section className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-5">
              <FluencyReportCard review={activeReview} defaultShowTurns />
            </section>
          )}
        </div>
      )}

      {/* Tab 2: 3 Calibration Sessions */}
      {tab === "calibration" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {CALIBRATION_EXAMPLES.map((c) => {
              const active = c.id === selectedCal;
              const tone =
                c.review.overall >= 4.0
                  ? "var(--success)"
                  : c.review.overall >= 2.5
                    ? "var(--warning)"
                    : "var(--danger)";
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCal(c.id)}
                  className={`text-left p-3.5 rounded-lg border transition-colors bg-[var(--surface)] ${
                    active ? "border-[var(--primary)]" : "border-[var(--border)] opacity-80 hover:opacity-100"
                  }`}
                >
                  <div className="text-xs font-semibold">{c.title}</div>
                  <div className="font-mono text-xs mt-1" style={{ color: tone }}>
                    {c.review.overall.toFixed(1)} / 5.0
                    {c.review.fluffPenaltyApplied ? " · Fluff penalized" : ""}
                  </div>
                </button>
              );
            })}
          </div>

          <section className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-5 space-y-3">
            <p className="text-xs sm:text-sm text-[var(--fg-muted)]">{calExample.subtitle}</p>
            <FluencyReportCard review={calExample.review} defaultShowTurns />
          </section>
        </div>
      )}

      {/* Tab 3: Open Rubric Spec */}
      {tab === "rubric" && (
        <div className="space-y-4">
          <section className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-5 space-y-3">
            <h2 className="text-xs font-mono uppercase tracking-wider text-[var(--fg-faint)]">
              01 · Five Weighted Axes
            </h2>
            <div className="space-y-3">
              {RUBRIC_AXES.map((ax) => (
                <div
                  key={ax.key}
                  className="rounded-md bg-[var(--bg)] border border-[var(--border-subtle)] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between text-sm font-semibold">
                    <span>{ax.name}</span>
                    <span className="font-mono text-xs text-[var(--fg-faint)]">
                      Weight: {ax.weight}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs leading-relaxed">
                    <div>
                      <div className="font-mono uppercase text-[var(--success)] mb-1">5.0 Signal</div>
                      <p>{ax.high}</p>
                    </div>
                    <div>
                      <div className="font-mono uppercase text-[var(--danger)] mb-1">
                        1.0 Anti-Pattern
                      </div>
                      <p className="text-[var(--fg-muted)]">{ax.low}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-5 space-y-3">
            <h2 className="text-xs font-mono uppercase tracking-wider text-[var(--fg-faint)]">
              02 · Turn Move Classification
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {(Object.keys(MOVE_META) as TurnMoveType[]).map((k) => (
                <div
                  key={k}
                  className="rounded-md bg-[var(--bg)] border border-[var(--border-subtle)] p-3 space-y-1.5"
                >
                  <MoveBadge move={k} />
                  <p className="text-[var(--fg-muted)] leading-relaxed">{MOVE_META[k].desc}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
