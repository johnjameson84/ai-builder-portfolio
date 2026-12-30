"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Check, Circle, Copy, ShieldCheck, Sparkles } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { createBuild, fetchProfileByUid, updateBuild } from "@/lib/data";
import { isSafeHttpUrl, parseVideoEmbed } from "@/lib/media";
import {
  analyzeTranscriptLocal,
  FIRST_BUILD_STARTER_TEMPLATE,
  parseJudgeJson,
} from "@/lib/fluency";
import { FluencyReportCard } from "./FluencyReportCard";
import {
  BuildBlueprint,
  BuildStatus,
  CATEGORY_OPTIONS,
  CHIP_SUGGESTIONS,
  computeDocumentationSignal,
  FailureEntry,
  PromptArtifact,
  sanitizeSessionReview,
  SessionReview,
  STATUS_OPTIONS,
} from "@/types/build";

interface BuildEditorProps {
  existing?: BuildBlueprint;
}

export function BuildEditor({ existing }: BuildEditorProps) {
  const router = useRouter();
  const { user, profile, signIn } = useAuth();

  const [title, setTitle] = useState(existing?.title || "");
  const [tagline, setTagline] = useState(existing?.tagline || "");
  const [status, setStatus] = useState<BuildStatus>(existing?.status || "Prototype");
  const [category, setCategory] = useState(existing?.category || "Agents & Workflows");
  const [isPublic, setIsPublic] = useState(existing ? existing.isPublic : true);
  const [liveUrl, setLiveUrl] = useState(existing?.liveUrl || "");
  const [repoUrl, setRepoUrl] = useState(existing?.repoUrl || "");
  const [coverImageUrl, setCoverImageUrl] = useState(existing?.coverImageUrl || "");
  const [videoUrl, setVideoUrl] = useState(existing?.videoUrl || "");
  const [goal, setGoal] = useState(existing?.goal || "");

  const [models, setModels] = useState<string[]>(existing?.models || []);
  const [tools, setTools] = useState<string[]>(existing?.tools || []);
  const [vendors, setVendors] = useState<string[]>(existing?.vendors || []);
  const [customModel, setCustomModel] = useState("");
  const [customTool, setCustomTool] = useState("");
  const [customVendor, setCustomVendor] = useState("");
  const [stackRationale, setStackRationale] = useState(existing?.stackRationale || "");

  const [prompts, setPrompts] = useState<PromptArtifact[]>(
    existing?.prompts?.length
      ? existing.prompts
      : [{ label: "", file: "", why: "", content: "" }]
  );

  const [failures, setFailures] = useState<FailureEntry[]>(
    existing?.failures?.length
      ? existing.failures
      : [{ failure: "", diagnosis: "", fix: "" }]
  );

  const [timeSpent, setTimeSpent] = useState(existing?.timeSpent || "");
  const [apiSpend, setApiSpend] = useState(existing?.apiSpend || "");
  const [scope, setScope] = useState(existing?.scope || "");
  const [verification, setVerification] = useState(existing?.verification || "");
  const [hasEvals, setHasEvals] = useState(existing?.hasEvals || false);

  // FluencyBench v0.1 optional Session Review state
  const [rawSessionLog, setRawSessionLog] = useState("");
  const [sessionReview, setSessionReview] = useState<SessionReview | null>(
    existing?.sessionReview || null
  );
  const [judgePromptText, setJudgePromptText] = useState("");
  const [judgeJsonInput, setJudgeJsonInput] = useState("");
  const [judgeModelName, setJudgeModelName] = useState("Claude 3.7 Sonnet");
  const [judgeError, setJudgeError] = useState<string | null>(null);
  const [copiedJudge, setCopiedJudge] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pick up SessionReview draft handed off from /benchmark
  useEffect(() => {
    if (existing || typeof window === "undefined") return;
    try {
      const raw = window.sessionStorage.getItem("fluencybench_draft");
      if (raw) {
        const parsed = sanitizeSessionReview(JSON.parse(raw) as SessionReview);
        if (parsed) setSessionReview(parsed);
        window.sessionStorage.removeItem("fluencybench_draft");
      }
    } catch {
      // Ignore invalid handoff state
    }
  }, [existing]);

  const signal = computeDocumentationSignal({
    goal,
    models,
    tools,
    vendors,
    stackRationale,
    prompts,
    failures,
    timeSpent,
    apiSpend,
    verification,
  });

  function toggleChip(
    list: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    val: string
  ) {
    if (list.includes(val)) {
      setter(list.filter((item) => item !== val));
    } else {
      setter([...list, val]);
    }
  }

  function addCustomChip(
    raw: string,
    list: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    clearInput: () => void
  ) {
    const clean = raw.trim();
    if (!clean) return;
    if (!list.some((x) => x.toLowerCase() === clean.toLowerCase())) {
      setter([...list, clean]);
    }
    clearInput();
  }

  function updatePrompt(index: number, patch: Partial<PromptArtifact>) {
    setPrompts((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  function updateFailure(index: number, patch: Partial<FailureEntry>) {
    setFailures((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  function handleLoadStarterExample() {
    const t = FIRST_BUILD_STARTER_TEMPLATE;
    setTitle(t.title);
    setTagline(t.tagline);
    setStatus(t.status);
    setCategory(t.category);
    setLiveUrl(t.liveUrl);
    setRepoUrl(t.repoUrl);
    setGoal(t.goal);
    setModels(t.models);
    setTools(t.tools);
    setVendors(t.vendors);
    setStackRationale(t.stackRationale);
    setPrompts(t.prompts);
    setFailures(t.failures);
    setTimeSpent(t.timeSpent);
    setApiSpend(t.apiSpend);
    setScope(t.scope);
    setVerification(t.verification);
    setHasEvals(t.hasEvals);
    setRawSessionLog(t.sampleRawLog);
    const local = analyzeTranscriptLocal(t.sampleRawLog);
    if (local) {
      setSessionReview(local.review);
      setJudgePromptText(local.judgePrompt);
    }
  }

  function handleAnalyzeSessionLog() {
    setJudgeError(null);
    const res = analyzeTranscriptLocal(rawSessionLog);
    if (!res) {
      setJudgeError("Paste at least one user prompt turn before evaluating.");
      return;
    }
    setSessionReview(res.review);
    setJudgePromptText(res.judgePrompt);
  }

  function handleExtractPromptsFromReview() {
    if (!sessionReview?.turnReview?.length) return;
    const highlights = sessionReview.turnReview
      .filter((t) => t.move === "brilliant" || t.move === "solid")
      .slice(0, 3)
      .map((t) => ({
        label: `Turn #${t.turn} (${t.move === "brilliant" ? "High-Leverage" : "Key Prompt"})`,
        file: "session-log.txt",
        why: t.rationale,
        content: t.prompt,
      }));
    if (!highlights.length) return;
    const existingNonEmpty = prompts.filter((p) => p.content.trim() || p.label.trim());
    setPrompts([...existingNonEmpty, ...highlights].slice(0, 6));
  }

  function handleImportJudgeJson() {
    setJudgeError(null);
    try {
      const upgraded = parseJudgeJson(
        judgeJsonInput,
        judgeModelName,
        sessionReview?.turnReview || [],
        sessionReview?.redactedCount || 0
      );
      setSessionReview(upgraded);
    } catch (err) {
      setJudgeError(
        err instanceof Error ? err.message : "Could not parse JSON returned by judge model."
      );
    }
  }

  function handleCopyJudgePrompt() {
    if (!judgePromptText) return;
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(judgePromptText);
    }
    setCopiedJudge(true);
    setTimeout(() => setCopiedJudge(false), 1800);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      let activeUser = user;
      if (!activeUser) {
        activeUser = await signIn();
        if (!activeUser) {
          setSaving(false);
          return;
        }
      }

      const activeProfile = profile || (await fetchProfileByUid(activeUser.uid));
      const ownerName =
        activeProfile?.displayName ||
        activeUser.displayName ||
        activeUser.email?.split("@")[0] ||
        "Builder";
      const ownerHandle =
        activeProfile?.handle ||
        ownerName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "") ||
        "builder";

      const input = {
        ownerHandle,
        ownerName,
        ownerRole: activeProfile?.role || "",
        isPublic,
        title: title.trim() || "Untitled AI Build",
        tagline,
        status,
        category,
        liveUrl,
        repoUrl,
        coverImageUrl,
        videoUrl,
        goal,
        models,
        tools,
        vendors,
        stackRationale,
        prompts,
        failures,
        timeSpent,
        apiSpend,
        scope,
        verification,
        hasEvals,
        sessionReview,
      };

      if (existing) {
        const updated = await updateBuild(existing.id, activeUser.uid, input, existing.createdAt);
        router.push(`/build/${updated.id}`);
      } else {
        const created = await createBuild(activeUser.uid, input);
        router.push(`/build/${created.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save build.");
    } finally {
      setSaving(false);
    }
  }

  const checklistItems = [
    { label: "Problem & Goal", done: signal.sections.goal },
    { label: "Stack & Vendors", done: signal.sections.stack },
    { label: "Prompts / Rules", done: signal.sections.prompts },
    { label: "AI Failures & Fix", done: signal.sections.failures },
    { label: "Verification / Cost", done: signal.sections.verification },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            {existing ? "Edit AI Build Blueprint" : "Document an AI Build"}
          </h1>
          <p className="text-xs sm:text-sm text-[var(--fg-muted)] mt-0.5">
            No fields are mandatory—publish whenever you&apos;re ready. Stronger context gives recruiters clearer proof of how you work with AI.
          </p>
        </div>
        {!existing && (
          <button
            type="button"
            onClick={handleLoadStarterExample}
            className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] font-medium self-start sm:self-auto shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Pre-fill Example (This App)</span>
          </button>
        )}
      </div>

      {/* Non-blocking Context Signal Strip */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2.5">
          <span className="font-semibold">Recruiter Context Signal (Optional)</span>
          <span
            className={`font-mono ${
              signal.filled >= 4 ? "text-[var(--success)]" : "text-[var(--fg-muted)]"
            }`}
          >
            {signal.filled} / {signal.total} sections filled
            {sessionReview ? ` · Fluency ${sessionReview.overall.toFixed(1)}/5` : ""}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
          {checklistItems.map((item) => (
            <div
              key={item.label}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded border bg-[var(--bg)] ${
                item.done
                  ? "border-[var(--success)] text-[var(--fg)]"
                  : "border-[var(--border-subtle)] text-[var(--fg-muted)]"
              }`}
            >
              {item.done ? (
                <Check className="w-3.5 h-3.5 text-[var(--success)] shrink-0" />
              ) : (
                <Circle className="w-3 h-3 shrink-0" />
              )}
              <span className="truncate">{item.label}</span>
            </div>
          ))}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="text-xs p-3.5 rounded-lg border border-[var(--danger)] bg-[var(--surface)] text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* 01 · Overview & Goal */}
        <section className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-5 space-y-3.5">
          <h2 className="text-xs font-mono uppercase tracking-wider text-[var(--fg-muted)]">
            01 · Project Overview & Goal
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Build Title</label>
              <input
                type="text"
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Support Ticket Triage & Escalation Agent"
                className="w-full text-sm px-3 py-2 rounded-md bg-[var(--bg)] border border-[var(--border)] focus:outline-none focus:border-[var(--fg)]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium mb-1">Stage</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as BuildStatus)}
                  className="w-full text-xs px-2.5 py-2 rounded-md bg-[var(--bg)] border border-[var(--border)]"
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full text-xs px-2.5 py-2 rounded-md bg-[var(--bg)] border border-[var(--border)]"
                >
                  {CATEGORY_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">One-line Summary</label>
            <input
              type="text"
              maxLength={240}
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="What does it do in one clear sentence?"
              className="w-full text-sm px-3 py-2 rounded-md bg-[var(--bg)] border border-[var(--border)] focus:outline-none focus:border-[var(--fg)]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">
              Problem & Goal <span className="text-[var(--fg-faint)] font-normal">(optional)</span>
            </label>
            <textarea
              rows={3}
              maxLength={2500}
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="What problem were you solving, and why was AI the right lever here?"
              className="w-full text-sm px-3 py-2 rounded-md bg-[var(--bg)] border border-[var(--border)] focus:outline-none focus:border-[var(--fg)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Live Demo URL</label>
              <input
                type="url"
                maxLength={300}
                value={liveUrl}
                onChange={(e) => setLiveUrl(e.target.value)}
                placeholder="https://..."
                className="w-full text-xs font-mono px-3 py-2 rounded-md bg-[var(--bg)] border border-[var(--border)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">GitHub / Source URL</label>
              <input
                type="url"
                maxLength={300}
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                placeholder="https://github.com/..."
                className="w-full text-xs font-mono px-3 py-2 rounded-md bg-[var(--bg)] border border-[var(--border)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-medium mb-1">
                Cover Screenshot URL{" "}
                <span className="text-[var(--fg-faint)] font-normal">(optional image link)</span>
              </label>
              <input
                type="url"
                maxLength={500}
                value={coverImageUrl}
                onChange={(e) => setCoverImageUrl(e.target.value)}
                placeholder="https://.../screenshot.png"
                className="w-full text-xs font-mono px-3 py-2 rounded-md bg-[var(--bg)] border border-[var(--border)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Demo Video URL{" "}
                <span className="text-[var(--fg-faint)] font-normal">(YouTube, Loom, or Vimeo)</span>
              </label>
              <input
                type="url"
                maxLength={500}
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://www.loom.com/share/... or https://youtu.be/..."
                className="w-full text-xs font-mono px-3 py-2 rounded-md bg-[var(--bg)] border border-[var(--border)]"
              />
            </div>
          </div>

          {(isSafeHttpUrl(coverImageUrl) || parseVideoEmbed(videoUrl)?.embedUrl) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {isSafeHttpUrl(coverImageUrl) && (
                <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-2 space-y-1">
                  <div className="text-xs font-mono text-[var(--fg-faint)]">Screenshot preview</div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={coverImageUrl}
                    alt="Cover screenshot preview"
                    className="w-full h-32 object-cover rounded"
                  />
                </div>
              )}
              {parseVideoEmbed(videoUrl)?.embedUrl && (
                <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-2 space-y-1">
                  <div className="text-xs font-mono text-[var(--fg-faint)]">
                    Video embed detected ({parseVideoEmbed(videoUrl)?.provider})
                  </div>
                  <div className="aspect-video w-full rounded overflow-hidden bg-black">
                    <iframe
                      src={parseVideoEmbed(videoUrl)?.embedUrl}
                      title="Video preview"
                      className="w-full h-full"
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* 02 · AI Stack, Tools & Vendors */}
        <section className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-5 space-y-4">
          <h2 className="text-xs font-mono uppercase tracking-wider text-[var(--fg-muted)]">
            02 · AI Models, Tools & Vendors
          </h2>

          <ChipSelector
            label="Models Used"
            suggestions={CHIP_SUGGESTIONS.models}
            selected={models}
            customValue={customModel}
            onCustomChange={setCustomModel}
            onToggle={(v) => toggleChip(models, setModels, v)}
            onAddCustom={() => addCustomChip(customModel, models, setModels, () => setCustomModel(""))}
            placeholder="Add another model..."
          />

          <ChipSelector
            label="AI Coding Agents, IDEs & Frameworks"
            suggestions={CHIP_SUGGESTIONS.tools}
            selected={tools}
            customValue={customTool}
            onCustomChange={setCustomTool}
            onToggle={(v) => toggleChip(tools, setTools, v)}
            onAddCustom={() => addCustomChip(customTool, tools, setTools, () => setCustomTool(""))}
            placeholder="Add another tool..."
          />

          <ChipSelector
            label="Supporting Vendors & Infrastructure"
            suggestions={CHIP_SUGGESTIONS.vendors}
            selected={vendors}
            customValue={customVendor}
            onCustomChange={setCustomVendor}
            onToggle={(v) => toggleChip(vendors, setVendors, v)}
            onAddCustom={() =>
              addCustomChip(customVendor, vendors, setVendors, () => setCustomVendor(""))
            }
            placeholder="Add another vendor..."
          />

          <div>
            <label className="block text-xs font-medium mb-1">
              Why did you pick this stack?{" "}
              <span className="text-[var(--fg-faint)] font-normal">(trade-offs, latency, cost, why not alternatives)</span>
            </label>
            <textarea
              rows={3}
              maxLength={2500}
              value={stackRationale}
              onChange={(e) => setStackRationale(e.target.value)}
              placeholder="e.g. Used a fast model for classification and a frontier model only for multi-doc synthesis..."
              className="w-full text-sm px-3 py-2 rounded-md bg-[var(--bg)] border border-[var(--border)] focus:outline-none focus:border-[var(--fg)]"
            />
          </div>
        </section>

        {/* 03 · Prompts & Context Engineering */}
        <section className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-mono uppercase tracking-wider text-[var(--fg-muted)]">
              03 · Key Prompts, System Instructions & Rules
            </h2>
            {prompts.length < 6 && (
              <button
                type="button"
                onClick={() =>
                  setPrompts([...prompts, { label: "", file: "", why: "", content: "" }])
                }
                className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-subtle)]"
              >
                <Plus className="w-3 h-3" />
                Add Prompt
              </button>
            )}
          </div>

          <div className="space-y-4">
            {prompts.map((p, idx) => (
              <div
                key={idx}
                className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg)] p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-[var(--fg-muted)]">
                    Artifact #{idx + 1}
                  </span>
                  {prompts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setPrompts(prompts.filter((_, i) => i !== idx))}
                      className="text-xs text-[var(--fg-muted)] hover:text-[var(--danger)] inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remove
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">Label</label>
                    <input
                      type="text"
                      maxLength={100}
                      value={p.label}
                      onChange={(e) => updatePrompt(idx, { label: e.target.value })}
                      placeholder="e.g. System Prompt, CLAUDE.md, Pivotal Debug Prompt"
                      className="w-full text-xs px-3 py-2 rounded-md bg-[var(--surface)] border border-[var(--border)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Filename / Context</label>
                    <input
                      type="text"
                      maxLength={120}
                      value={p.file}
                      onChange={(e) => updatePrompt(idx, { file: e.target.value })}
                      placeholder="e.g. prompts/router.txt or CLAUDE.md"
                      className="w-full text-xs font-mono px-3 py-2 rounded-md bg-[var(--surface)] border border-[var(--border)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Why this prompt mattered</label>
                  <input
                    type="text"
                    maxLength={400}
                    value={p.why}
                    onChange={(e) => updatePrompt(idx, { why: e.target.value })}
                    placeholder="What behavior did this constraint unlock or stop?"
                    className="w-full text-xs px-3 py-2 rounded-md bg-[var(--surface)] border border-[var(--border)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Prompt / Rules Content</label>
                  <textarea
                    rows={4}
                    maxLength={6000}
                    value={p.content}
                    onChange={(e) => updatePrompt(idx, { content: e.target.value })}
                    placeholder="Paste your high-leverage prompt, schema instruction, or rules snippet..."
                    className="w-full text-xs font-mono px-3 py-2 rounded-md bg-[var(--surface)] border border-[var(--border)] focus:outline-none focus:border-[var(--fg)]"
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 04 · Where AI Failed & How I Fixed It */}
        <section className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-mono uppercase tracking-wider text-[var(--fg-muted)]">
              04 · Human-in-the-Loop: Where AI Failed & How You Fixed It
            </h2>
            {failures.length < 6 && (
              <button
                type="button"
                onClick={() =>
                  setFailures([...failures, { failure: "", diagnosis: "", fix: "" }])
                }
                className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-subtle)]"
              >
                <Plus className="w-3 h-3" />
                Add Failure/Fix
              </button>
            )}
          </div>

          <div className="space-y-4">
            {failures.map((f, idx) => (
              <div
                key={idx}
                className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg)] p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-[var(--fg-muted)]">
                    Issue #{idx + 1}
                  </span>
                  {failures.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setFailures(failures.filter((_, i) => i !== idx))}
                      className="text-xs text-[var(--fg-muted)] hover:text-[var(--danger)] inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remove
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">What went wrong?</label>
                  <input
                    type="text"
                    maxLength={300}
                    value={f.failure}
                    onChange={(e) => updateFailure(idx, { failure: e.target.value })}
                    placeholder="e.g. Model hallucinated nonexistent SQL columns or broke webhook idempotency"
                    className="w-full text-sm px-3 py-2 rounded-md bg-[var(--surface)] border border-[var(--border)]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">Diagnosis</label>
                    <textarea
                      rows={2}
                      maxLength={1000}
                      value={f.diagnosis}
                      onChange={(e) => updateFailure(idx, { diagnosis: e.target.value })}
                      placeholder="Why did the model or agent get stuck?"
                      className="w-full text-sm px-3 py-2 rounded-md bg-[var(--surface)] border border-[var(--border)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Your Engineering Fix</label>
                    <textarea
                      rows={2}
                      maxLength={1500}
                      value={f.fix}
                      onChange={(e) => updateFailure(idx, { fix: e.target.value })}
                      placeholder="How did you constrain, verify, or architect around it?"
                      className="w-full text-sm px-3 py-2 rounded-md bg-[var(--surface)] border border-[var(--border)]"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 05 · Reality Check & Verification */}
        <section className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-5 space-y-3.5">
          <h2 className="text-xs font-mono uppercase tracking-wider text-[var(--fg-muted)]">
            05 · Build Reality Check & Verification
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Time Spent</label>
              <input
                type="text"
                maxLength={60}
                value={timeSpent}
                onChange={(e) => setTimeSpent(e.target.value)}
                placeholder="e.g. 12 hrs"
                className="w-full text-xs font-mono px-3 py-2 rounded-md bg-[var(--bg)] border border-[var(--border)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">API / Infra Cost</label>
              <input
                type="text"
                maxLength={80}
                value={apiSpend}
                onChange={(e) => setApiSpend(e.target.value)}
                placeholder="e.g. ~$15 build + $0.004/run"
                className="w-full text-xs font-mono px-3 py-2 rounded-md bg-[var(--bg)] border border-[var(--border)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Scope / Usage</label>
              <input
                type="text"
                maxLength={120}
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                placeholder="e.g. Solo build · 20 weekly users"
                className="w-full text-xs font-mono px-3 py-2 rounded-md bg-[var(--bg)] border border-[var(--border)]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Testing, Guardrails & Evals</label>
            <textarea
              rows={2}
              maxLength={2500}
              value={verification}
              onChange={(e) => setVerification(e.target.value)}
              placeholder="How did you test output quality, edge cases, or regressions?"
              className="w-full text-sm px-3 py-2 rounded-md bg-[var(--bg)] border border-[var(--border)] focus:outline-none focus:border-[var(--fg)]"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs cursor-pointer select-none">
            <input
              type="checkbox"
              checked={hasEvals}
              onChange={(e) => setHasEvals(e.target.checked)}
              className="accent-[var(--primary)]"
            />
            <span>Includes automated evals or repeatable test cases</span>
          </label>
        </section>

        {/* 06 · Optional FluencyBench v0.1 Session Review */}
        <section className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-mono uppercase tracking-wider text-[var(--fg-muted)]">
                06 · AI Session Review (FluencyBench v0.1 · Optional)
              </h2>
              <p className="text-xs text-[var(--fg-faint)] mt-0.5">
                Paste your multi-turn prompt log to generate a scrubbed, recruiter-ready Session Game Review card.
              </p>
            </div>
            {sessionReview && (
              <button
                type="button"
                onClick={() => setSessionReview(null)}
                className="text-xs text-[var(--fg-muted)] hover:text-[var(--danger)] inline-flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" />
                Remove Review
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            <textarea
              rows={4}
              value={rawSessionLog}
              onChange={(e) => setRawSessionLog(e.target.value)}
              placeholder="Paste user prompts separated by blank lines. API keys, Bearer/JWT tokens, env secrets, and emails are scrubbed locally in-browser."
              className="w-full text-xs font-mono p-3 rounded-md bg-[var(--bg)] border border-[var(--border)] focus:outline-none focus:border-[var(--fg)]"
            />
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={handleAnalyzeSessionLog}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-subtle)] font-medium"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--success)]" />
                Scrub &amp; Run Local Review
              </button>

              {sessionReview && (
                <button
                  type="button"
                  onClick={handleExtractPromptsFromReview}
                  className="px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-subtle)]"
                >
                  Copy Top Turns to Section 03
                </button>
              )}

              {judgePromptText && (
                <button
                  type="button"
                  onClick={handleCopyJudgePrompt}
                  className="inline-flex items-center gap-1.5 font-mono px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-subtle)]"
                >
                  {copiedJudge ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[var(--success)]" />
                      Copied Judge Prompt
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy LLM-Judge Prompt
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          <details className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg)] p-3 text-xs">
            <summary className="cursor-pointer font-medium select-none">
              Optional: Paste Semantic LLM-Judge JSON (Claude / Gemini / ChatGPT)
            </summary>
            <div className="mt-2.5 space-y-2.5 pt-2.5 border-t border-[var(--border-subtle)]">
              <div className="flex flex-wrap items-center gap-2">
                <label className="text-[var(--fg-muted)]">Judge Model:</label>
                <input
                  type="text"
                  maxLength={60}
                  value={judgeModelName}
                  onChange={(e) => setJudgeModelName(e.target.value)}
                  className="font-mono text-xs px-2.5 py-1 rounded bg-[var(--surface)] border border-[var(--border)]"
                />
              </div>
              <textarea
                rows={4}
                value={judgeJsonInput}
                onChange={(e) => setJudgeJsonInput(e.target.value)}
                placeholder='Paste JSON returned from the calibrated FluencyBench judge prompt...'
                className="w-full font-mono text-xs p-2.5 rounded bg-[var(--surface)] border border-[var(--border)]"
              />
              <button
                type="button"
                onClick={handleImportJudgeJson}
                className="px-3 py-1.5 rounded bg-[var(--primary)] text-[var(--primary-fg)] font-medium hover:opacity-90"
              >
                Attach LLM-Judge Report
              </button>
            </div>
          </details>

          {judgeError && <div className="text-xs text-[var(--danger)]">{judgeError}</div>}

          {sessionReview && (
            <div className="pt-2 border-t border-[var(--border-subtle)]">
              <FluencyReportCard review={sessionReview} />
            </div>
          )}
        </section>

        {/* Visibility & Submit Bar */}
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="accent-[var(--primary)]"
            />
            <span>
              <strong>Public build</strong>{" "}
              <span className="text-[var(--fg-muted)]">
                (visible on Explore and your shareable profile; uncheck to save as a private draft)
              </span>
            </span>
          </label>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => router.back()}
              className="text-xs px-3 py-2 rounded-md border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-subtle)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="text-xs sm:text-sm px-4 py-2 rounded-md bg-[var(--primary)] text-[var(--primary-fg)] font-medium hover:opacity-90 disabled:opacity-50"
            >
              {saving
                ? "Saving..."
                : !user
                  ? "Sign in with Google & Publish"
                  : existing
                    ? "Save Changes"
                    : isPublic
                      ? "Publish Build"
                      : "Save Private Draft"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

interface ChipSelectorProps {
  label: string;
  suggestions: string[];
  selected: string[];
  customValue: string;
  onCustomChange: (v: string) => void;
  onToggle: (v: string) => void;
  onAddCustom: () => void;
  placeholder: string;
}

function ChipSelector({
  label,
  suggestions,
  selected,
  customValue,
  onCustomChange,
  onToggle,
  onAddCustom,
  placeholder,
}: ChipSelectorProps) {
  const allChips = [...suggestions, ...selected.filter((s) => !suggestions.includes(s))];

  return (
    <div className="space-y-2">
      <div className="text-xs font-medium">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {allChips.map((chip) => {
          const active = selected.includes(chip);
          return (
            <button
              key={chip}
              type="button"
              onClick={() => onToggle(chip)}
              className={`text-xs font-mono px-2.5 py-1 rounded-md border transition-colors ${
                active
                  ? "bg-[var(--primary)] text-[var(--primary-fg)] border-[var(--primary)]"
                  : "bg-[var(--bg)] border-[var(--border)] text-[var(--fg)] hover:bg-[var(--surface-subtle)]"
              }`}
            >
              {active ? "✓ " : "+ "}
              {chip}
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-2 max-w-xs">
        <input
          type="text"
          maxLength={60}
          value={customValue}
          onChange={(e) => onCustomChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onAddCustom();
            }
          }}
          placeholder={placeholder}
          className="flex-1 text-xs font-mono px-2.5 py-1.5 rounded-md bg-[var(--bg)] border border-[var(--border)] focus:outline-none focus:border-[var(--fg)]"
        />
        <button
          type="button"
          onClick={onAddCustom}
          className="text-xs px-2.5 py-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-subtle)]"
        >
          Add
        </button>
      </div>
    </div>
  );
}
