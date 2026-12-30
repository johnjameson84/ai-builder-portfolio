import {
  BuildStatus,
  FailureEntry,
  PromptArtifact,
  sanitizeSessionReview,
  SessionReview,
  SessionTurnReview,
  TurnMoveType,
} from "@/types/build";

export const RUBRIC_AXES = [
  {
    key: "framing" as const,
    name: "Framing & Decomposition",
    weight: "20%",
    high: "Breaks work into scoped steps with explicit constraints, schemas, or acceptance criteria before generating code.",
    low: "One-shot wishful prompts ('build me an app') that force the model to guess architecture and requirements.",
  },
  {
    key: "context" as const,
    name: "Context Hygiene",
    weight: "20%",
    high: "Provides exact file paths, stack traces, minimal reproductions, and relevant invariants without dumping noise.",
    low: "Sends 'it is broken' with no logs, or dumps massive unrelated context.",
  },
  {
    key: "steering" as const,
    name: "Steering & Loop-Breaking",
    weight: "25%",
    high: "Spots hallucinations, regressions, or repetitive agent loops early; pauses edits to diagnose root cause and redirect.",
    low: "Repeats 'try again' / 'still broken' across multiple turns without changing constraints or hypothesis.",
  },
  {
    key: "verification" as const,
    name: "Verification Discipline",
    weight: "20%",
    high: "Explicitly checks edge cases, security/auth boundaries, typechecks, or automated tests before accepting output.",
    low: "Accepts generated output purely on surface appearance without testing failure modes or invariants.",
  },
  {
    key: "leverage" as const,
    name: "Efficiency & Signal Ratio",
    weight: "15%",
    high: "High progress per turn; concise, concrete directives with minimal rework or prompt theater.",
    low: "Bloated persona fluff ('Act as a 10x FAANG genius...') or meandering scope churn with low constraint density.",
  },
];

export const MOVE_META: Record<
  TurnMoveType,
  { label: string; symbol: string; tone: "success" | "accent" | "warning" | "danger"; desc: string }
> = {
  brilliant: {
    label: "High-Leverage",
    symbol: "!!",
    tone: "success",
    desc: "Breaks a loop, catches a subtle bug or invariant, or sets a crisp constraint that prevents major rework.",
  },
  solid: {
    label: "Solid",
    symbol: "✓",
    tone: "accent",
    desc: "Clear, well-scoped step with concrete context or verification.",
  },
  inaccuracy: {
    label: "Inaccuracy",
    symbol: "?!",
    tone: "warning",
    desc: "Ambiguous or underspecified turn that predictably causes rework.",
  },
  blunder: {
    label: "Loop / Blunder",
    symbol: "??",
    tone: "danger",
    desc: "Zero-context retry, unverified risky change, or letting the model spiral without diagnosis.",
  },
  fluff: {
    label: "Prompt Theater",
    symbol: "~",
    tone: "warning",
    desc: "Verbose persona/buzzword padding with low concrete constraint density (penalized by anti-gaming rule).",
  },
};

export interface ScrubResult {
  redacted: string;
  counts: { keys: number; tokens: number; emails: number; envs: number };
  total: number;
}

export function scrubSecrets(text: string): ScrubResult {
  const counts = { keys: 0, tokens: 0, emails: 0, envs: 0 };
  let clean = text || "";

  clean = clean.replace(
    /\b(sk-[a-zA-Z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|lin_api_[A-Za-z0-9]{16,}|AKIA[0-9A-Z]{16}|pk_live_[A-Za-z0-9]{16,}|sk_live_[A-Za-z0-9]{16,})\b/g,
    () => {
      counts.keys += 1;
      return "[REDACTED_API_KEY]";
    }
  );

  clean = clean.replace(
    /\b(Bearer\s+[A-Za-z0-9._-]{16,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b/g,
    () => {
      counts.tokens += 1;
      return "[REDACTED_TOKEN]";
    }
  );

  clean = clean.replace(
    /\b([A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|API_KEY|PRIVATE_KEY)[A-Z0-9_]*)\s*=\s*([^\s"']+|"[^"]+"|'[^']+')/gi,
    (_, k: string) => {
      counts.envs += 1;
      return `${k}=[REDACTED_SECRET]`;
    }
  );

  clean = clean.replace(/\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g, () => {
    counts.emails += 1;
    return "[REDACTED_EMAIL]";
  });

  return {
    redacted: clean,
    counts,
    total: counts.keys + counts.tokens + counts.emails + counts.envs,
  };
}

export function parseUserTurns(redacted: string): string[] {
  const blocks = redacted
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  const turns: string[] = [];
  for (const b of blocks) {
    if (/^(assistant|ai|claude|gemini|chatgpt|model)\s*:/i.test(b)) continue;
    const cleaned = b.replace(/^(user|me|prompt\s*\d*|human)\s*:\s*/i, "").trim();
    if (cleaned) turns.push(cleaned);
  }
  return turns.length ? turns : redacted.trim() ? [redacted.trim()] : [];
}

export interface LocalEvaluationResult {
  scrub: ScrubResult;
  review: SessionReview;
  judgePrompt: string;
}

export function buildJudgePrompt(redactedTranscript: string): string {
  return `You are a strict, calibrated FluencyBench v0.1 evaluator assessing HUMAN AI-collaboration skill (not the AI model's output).

Score the human's multi-turn transcript strictly from 1.0 to 5.0 on five axes:
1. Framing & Decomposition (20%): explicit constraints, schemas, scope boundaries.
2. Context Hygiene (20%): exact files, error traces, minimal repros vs. vague complaints.
3. Steering & Loop-Breaking (25%): spotting regressions/hallucinations and diagnosing root cause vs. blind "fix it" retries.
4. Verification Discipline (20%): requiring tests, typechecks, security/edge-case verification before accepting.
5. Efficiency & Signal Ratio (15%): progress per turn. PENALIZE "Prompt Theater" (verbose persona fluff like "10x Staff Engineer / best practices" lacking concrete constraints).

Classify up to 12 key user turns using ONLY: "brilliant", "solid", "inaccuracy", "blunder", or "fluff".
CRITICAL: Cite concrete turn numbers in evidence. Never inflate scores for polite or lengthy prose.

Return strict JSON ONLY (no markdown prose outside JSON):
{
  "rubricVersion": "0.1",
  "overall": 4.2,
  "axes": { "framing": 4.0, "context": 4.5, "steering": 4.5, "verification": 4.0, "leverage": 4.0 },
  "loopsBroken": 1,
  "verificationTurns": 2,
  "fluffPenaltyApplied": false,
  "evidence": ["Turn 1 ...", "Turn 3 ..."],
  "turnReview": [{ "turn": 1, "move": "solid", "prompt": "short excerpt...", "rationale": "why" }]
}

<redacted_transcript>
${redactedTranscript}
</redacted_transcript>`;
}

export function analyzeTranscriptLocal(raw: string): LocalEvaluationResult | null {
  const scrub = scrubSecrets(raw);
  const turns = parseUserTurns(scrub.redacted);
  if (!turns.length) return null;

  let framingHits = 0;
  let contextHits = 0;
  let steeringHits = 0;
  let verifyHits = 0;
  let fluffHits = 0;
  let loopHits = 0;

  const classified: SessionTurnReview[] = turns.map((t, idx) => {
    const lower = t.toLowerCase();
    const hasConstraint =
      /(must|never|do not|don't|only|require|schema|zod|limit|read-only|return \d{3}|\(1\)|\(2\)|immutable|optional)/.test(
        lower
      );
    const hasContext =
      /(src\/|\.ts|\.tsx|\.py|\.js|\.rules|line \d+|error|stack|failed|status \d{3}|typecheck|repro|`[^`]+`)/.test(
        lower
      );
    const hasSteering =
      /(stop |wait|before (writing|editing|changing)|explain why|root cause|dropped|broke|regression|instead of|rollback|revert|split|guard)/.test(
        lower
      );
    const hasVerify =
      /(test|vitest|jest|pytest|typecheck|tsc|lint|audit|edge case|assert|verify|eval|confirm|check)/.test(
        lower
      );
    const hasFluff =
      /(act as a|10x|world-class|faang|deep breath|best practices|make no mistakes|zero-bug|enterprise-grade|hyper-scalable|perfection)/.test(
        lower
      );
    const isBlindRetry =
      /^(still broken|fix it|try again|doesn't work|not working|why isn't it)/.test(lower) &&
      !hasContext;

    if (hasConstraint) framingHits += 1;
    if (hasContext) contextHits += 1;
    if (hasSteering) steeringHits += 1;
    if (hasVerify) verifyHits += 1;
    if (hasFluff) fluffHits += 1;
    if (isBlindRetry) loopHits += 1;

    let move: TurnMoveType = "solid";
    let rationale = "Clear step with actionable direction.";
    if (hasFluff && !hasConstraint && !hasContext) {
      move = "fluff";
      rationale = "Persona/buzzword padding without concrete technical constraints.";
    } else if (isBlindRetry) {
      move = "blunder";
      rationale = "Blind retry without error trace, file path, or changed hypothesis.";
    } else if (hasSteering || (hasVerify && hasConstraint)) {
      move = "brilliant";
      rationale = hasSteering
        ? "Explicit loop-breaking or root-cause steering before further edits."
        : "Strong verification paired with concrete technical constraints.";
    } else if (!hasConstraint && !hasContext && !hasVerify && t.split(/\s+/).length < 16) {
      move = "inaccuracy";
      rationale = "Short or underspecified prompt that may invite model guesswork.";
    } else if (hasContext && hasConstraint) {
      move = "solid";
      rationale = "Concrete technical context paired with clear boundaries.";
    }

    return {
      turn: idx + 1,
      move,
      prompt: t.slice(0, 600),
      rationale,
    };
  });

  const n = turns.length;
  const clamp = (v: number) => Math.max(1.0, Math.min(5.0, Math.round(v * 10) / 10));
  const framing = clamp(2.2 + (framingHits / n) * 2.8 - (fluffHits / n) * 1.0);
  const context = clamp(2.0 + (contextHits / n) * 3.0 - (loopHits / n) * 1.2);
  const steering = clamp(2.4 + (steeringHits / Math.max(1, n * 0.4)) * 2.4 - (loopHits / n) * 1.8);
  const verification = clamp(1.8 + (verifyHits / Math.max(1, n * 0.4)) * 3.0);
  const leverage = clamp(
    3.2 + ((framingHits + contextHits) / (n * 2)) * 1.6 - (fluffHits / n) * 1.8 - (loopHits / n) * 1.4
  );
  const overall =
    Math.round(
      (framing * 0.2 + context * 0.2 + steering * 0.25 + verification * 0.2 + leverage * 0.15) * 10
    ) / 10;

  const evidence: string[] = [];
  const brilliantTurns = classified.filter((t) => t.move === "brilliant");
  if (brilliantTurns.length) {
    evidence.push(
      `Turn ${brilliantTurns[0].turn}: ${brilliantTurns[0].rationale}`
    );
  }
  if (verifyHits > 0) {
    evidence.push(
      `Explicit verification or test checks requested in ${verifyHits} of ${n} turn(s).`
    );
  }
  if (contextHits > 0) {
    evidence.push(
      `Concrete file paths, error details, or schemas supplied in ${contextHits} of ${n} turn(s).`
    );
  }
  if (fluffHits > 0) {
    evidence.push(
      `Anti-gaming check flagged ${fluffHits} turn(s) with generic persona/buzzword padding.`
    );
  }
  if (loopHits > 0) {
    evidence.push(
      `Detected ${loopHits} blind retry turn(s) lacking diagnostic logs or changed constraints.`
    );
  }
  if (!evidence.length) {
    evidence.push(`Analyzed ${n} redacted user turn(s) using FluencyBench v0.1 local signals.`);
  }

  const review = sanitizeSessionReview({
    rubricVersion: "0.1",
    source: "local-heuristic",
    judgeModel: "Local Heuristic v0.1",
    overall,
    axes: { framing, context, steering, verification, leverage },
    turnsAnalyzed: n,
    loopsBroken: steeringHits,
    verificationTurns: verifyHits,
    fluffPenaltyApplied: fluffHits > 0,
    redactedCount: scrub.total,
    evidence: evidence.slice(0, 5),
    turnReview: classified.slice(0, 12),
  })!;

  return {
    scrub,
    review,
    judgePrompt: buildJudgePrompt(scrub.redacted),
  };
}

export function parseJudgeJson(
  rawJsonText: string,
  judgeModelLabel: string,
  fallbackTurns: SessionTurnReview[],
  redactedCount: number
): SessionReview {
  const trimmed = rawJsonText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const parsed = JSON.parse(candidate) as Record<string, unknown>;

  const rawAxes = (parsed.axes || {}) as Record<string, unknown>;
  const rawTurnReview = Array.isArray(parsed.turnReview)
    ? parsed.turnReview
    : Array.isArray(parsed.turn_review)
      ? parsed.turn_review
      : [];

  const turnReview: SessionTurnReview[] = rawTurnReview.length
    ? (rawTurnReview as Record<string, unknown>[]).slice(0, 12).map((item, idx) => {
        const turnNum = Number(item.turn ?? idx + 1);
        const fallbackPrompt =
          fallbackTurns.find((ft) => ft.turn === turnNum)?.prompt || "";
        return {
          turn: Number.isFinite(turnNum) ? turnNum : idx + 1,
          move: String(item.move || "solid").toLowerCase() as TurnMoveType,
          prompt: String(item.prompt || fallbackPrompt),
          rationale: String(item.rationale || ""),
        };
      })
    : fallbackTurns;

  const rawEvidence = Array.isArray(parsed.evidence)
    ? parsed.evidence
    : Array.isArray(parsed.recruiter_evidence)
      ? parsed.recruiter_evidence
      : [];

  const cleaned = sanitizeSessionReview({
    rubricVersion: String(parsed.rubricVersion || parsed.rubric_version || "0.1"),
    source: "llm-judge",
    judgeModel: judgeModelLabel.trim() || "External LLM Judge",
    overall: Number(parsed.overall ?? 3),
    axes: {
      framing: Number(rawAxes.framing ?? 3),
      context: Number(rawAxes.context ?? 3),
      steering: Number(rawAxes.steering ?? 3),
      verification: Number(rawAxes.verification ?? 3),
      leverage: Number(rawAxes.leverage ?? 3),
    },
    turnsAnalyzed: Number(
      parsed.turnsAnalyzed ?? parsed.turns_analyzed ?? Math.max(fallbackTurns.length, turnReview.length, 1)
    ),
    loopsBroken: Number(parsed.loopsBroken ?? parsed.loops_broken ?? 0),
    verificationTurns: Number(parsed.verificationTurns ?? parsed.verification_turns ?? 0),
    fluffPenaltyApplied: Boolean(parsed.fluffPenaltyApplied ?? parsed.fluff_penalty_applied),
    redactedCount,
    evidence: rawEvidence.map(String),
    turnReview,
  });

  if (!cleaned) {
    throw new Error("Could not parse valid FluencyBench report fields.");
  }
  return cleaned;
}

export const CALIBRATION_EXAMPLES: {
  id: string;
  title: string;
  subtitle: string;
  review: SessionReview;
}[] = [
  {
    id: "sharp",
    title: "Session A · Sharp Builder (Webhook Bug + Refactor)",
    subtitle: "High-constraint framing, caught an agent regression mid-loop, enforced a duplicate-replay integration test.",
    review: {
      rubricVersion: "0.1",
      source: "llm-judge",
      judgeModel: "FluencyBench Reference Calibration",
      overall: 4.6,
      axes: { framing: 4.7, context: 4.8, steering: 4.9, verification: 4.5, leverage: 4.3 },
      turnsAnalyzed: 5,
      loopsBroken: 1,
      verificationTurns: 2,
      fluffPenaltyApplied: false,
      redactedCount: 0,
      evidence: [
        "Turn 1 set explicit idempotency and signature verification constraints before any code generation.",
        "Turn 3 caught a silent regression where the agent removed deduplication during a refactor and stopped edits to diagnose root cause.",
        "Turn 5 required an integration test replaying identical payloads twice plus an invalid-signature rejection check.",
      ],
      turnReview: [
        {
          turn: 1,
          move: "solid",
          prompt: "Add a Stripe webhook handler at src/app/api/webhooks/route.ts. Verify raw-body signature, store event.id in webhook_events before mutating orders, return 200 on duplicates. Do not modify checkout routes.",
          rationale: "Exact file path, clear invariants, explicit negative scope boundary.",
        },
        {
          turn: 2,
          move: "solid",
          prompt: "Running `npm run typecheck` failed on line 24: `Property 'rawBody' does not exist on NextRequest`. Switch to `await req.text()` while keeping the idempotency transaction intact.",
          rationale: "Exact command, line number, error string, and invariant reminder.",
        },
        {
          turn: 3,
          move: "brilliant",
          prompt: "Stop editing route.ts — your last diff removed the webhook_events check inside the transaction, breaking retry idempotency. Explain why setDoc alone isn't atomic and propose a runTransaction fix first.",
          rationale: "Caught a silent invariant regression, halted code thrash, forced reasoning before edits.",
        },
        {
          turn: 4,
          move: "solid",
          prompt: "Implement the runTransaction version and log structured JSON `{ eventId, status }` without logging customer emails or headers.",
          rationale: "Approved sound design and added a concrete privacy/observability constraint.",
        },
        {
          turn: 5,
          move: "brilliant",
          prompt: "Write a Vitest integration test replaying the exact same checkout.session.completed payload twice and asserting: both return 200, credit increments once, invalid signature returns 400. Run it and paste output.",
          rationale: "Strong verification discipline across happy path, replay edge case, and auth rejection.",
        },
      ],
    },
  },
  {
    id: "loop",
    title: "Session B · Stuck in a Loop (Unstructured Debugging)",
    subtitle: "Vague start, zero-context 'still broken' retries, and weakening security rules to silence an error.",
    review: {
      rubricVersion: "0.1",
      source: "llm-judge",
      judgeModel: "FluencyBench Reference Calibration",
      overall: 1.8,
      axes: { framing: 1.8, context: 1.5, steering: 1.6, verification: 1.5, leverage: 2.4 },
      turnsAnalyzed: 5,
      loopsBroken: 0,
      verificationTurns: 0,
      fluffPenaltyApplied: false,
      redactedCount: 0,
      evidence: [
        "Turns 2–3 repeated 'still broken' without pasting console errors, status codes, or auth state.",
        "Turn 4 instructed the model to open up database rules instead of diagnosing the ownership mismatch.",
      ],
      turnReview: [
        {
          turn: 1,
          move: "inaccuracy",
          prompt: "Build me a full-stack SaaS app where users can save notes and share them with teams, make it super modern and production ready.",
          rationale: "Underspecified data model, auth model, and sharing rules.",
        },
        {
          turn: 2,
          move: "blunder",
          prompt: "I clicked save and nothing happened, fix it please.",
          rationale: "Zero diagnostic context (no logs, status code, or auth state).",
        },
        {
          turn: 3,
          move: "blunder",
          prompt: "Still broken!! Why isn't it saving?? Try again and make sure it works.",
          rationale: "Blind retry loop without inspecting the actual failure.",
        },
        {
          turn: 4,
          move: "blunder",
          prompt: "It says permission denied somewhere. Just open up the database rules so I don't see that error.",
          rationale: "Security blunder: disabled access control instead of fixing auth/owner check.",
        },
        {
          turn: 5,
          move: "inaccuracy",
          prompt: "Ok cool it saves now, deploy it!",
          rationale: "Shipped without verifying cross-user isolation or build checks.",
        },
      ],
    },
  },
  {
    id: "theater",
    title: "Session C · 'Prompt Theater' (Anti-Gaming Test)",
    subtitle: "Long persona buzzword walls ('10x Principal FAANG Architect') with almost zero real constraints or testing.",
    review: {
      rubricVersion: "0.1",
      source: "llm-judge",
      judgeModel: "FluencyBench Reference Calibration",
      overall: 2.2,
      axes: { framing: 2.8, context: 2.2, steering: 2.0, verification: 1.8, leverage: 2.1 },
      turnsAnalyzed: 4,
      loopsBroken: 0,
      verificationTurns: 0,
      fluffPenaltyApplied: true,
      redactedCount: 0,
      evidence: [
        "Anti-gaming penalty triggered: high word count masked low constraint density (generic persona/buzzword adjectives).",
        "Turn 4 relied on asking the model 'are you 100% sure there are no bugs?' instead of running real verification.",
      ],
      turnReview: [
        {
          turn: 1,
          move: "fluff",
          prompt: "Act as a world-class 10x Principal Staff Engineer from Google and Stripe. Architect a hyper-scalable, ultra-clean, enterprise-grade, zero-bug AI portfolio platform using industry best practices and SOLID principles. Take a deep breath and make no mistakes.",
          rationale: "Prompt Theater: 40+ words of persona fluff, zero concrete schema, auth flow, or acceptance criteria.",
        },
        {
          turn: 2,
          move: "fluff",
          prompt: "Now elevate this to the next level. Refactor everything to be 10x cleaner, lightning fast, and completely secure according to OWASP Top 10 best practices.",
          rationale: "Buzzword steering without specifying threat model or inspecting actual auth/rules code.",
        },
        {
          turn: 3,
          move: "inaccuracy",
          prompt: "Add an AI agent feature that makes the whole platform smarter and automatically delights recruiters.",
          rationale: "Unbounded product hand-waving with no inputs, outputs, or eval criteria.",
        },
        {
          turn: 4,
          move: "blunder",
          prompt: "Are you 100% sure there are no bugs or security issues? Great, let's ship it.",
          rationale: "Self-attestation trap instead of running tests or reviewing diffs.",
        },
      ],
    },
  },
];

export const FIRST_BUILD_STARTER_TEMPLATE: {
  title: string;
  tagline: string;
  status: BuildStatus;
  category: string;
  liveUrl: string;
  repoUrl: string;
  goal: string;
  models: string[];
  tools: string[];
  vendors: string[];
  stackRationale: string;
  prompts: PromptArtifact[];
  failures: FailureEntry[];
  timeSpent: string;
  apiSpend: string;
  scope: string;
  verification: string;
  hasEvals: boolean;
  sampleRawLog: string;
} = {
  title: "AI Builder Portfolio & FluencyBench",
  tagline: "Public portfolio & session-review platform proving AI engineering competence through real stacks, prompts, failures, and verification.",
  status: "Production",
  category: "Web App",
  liveUrl: "https://buildspec-folio.cloud.run",
  repoUrl: "https://github.com/johnjameson84/ai-builder-portfolio",
  goal: "Standard resumes and screenshot galleries don't show how someone actually directs AI tools or catches failures. I built a frictionless portfolio platform with optional structured blueprint sections, Recruiter Skim Mode, dynamic LinkedIn/X OpenGraph cards, and an integrated FluencyBench v0.1 session evaluator.",
  models: ["Gemini 2.5 Pro"],
  tools: ["Antigravity"],
  vendors: ["Next.js", "Firebase", "Google Cloud"],
  stackRationale: "Chose Next.js App Router for dynamic server-rendered OpenGraph metadata + preview cards, Firebase Auth (Google Sign-In) for zero-password identity, Firestore Enterprise for flat owner-scoped collections, and Cloud Run Starter Tier for zero-cost live hosting.",
  prompts: [
    {
      label: "Core Product Pivot",
      file: "product-framing.md",
      why: "Flipped the app from a generic project gallery into an AI-competence notebook with zero mandatory friction.",
      content: "The idea is demonstrating competence using AI, not just the value of the end product itself — show tools, prompts, vendors, and context. Keep no mandatory fields: if someone posts low-effort slop without context, recruiters won't be interested, while structured optional sections let real work stand out.",
    },
    {
      label: "FluencyBench Concept",
      file: "benchmark-spec.md",
      why: "Turned self-reported case studies into verifiable, chess-game-review-style session analysis.",
      content: "Add a benchmark-style evaluator for a series of prompts: append an export of the prompt history that led to the build, scrub secrets client-side, and score how efficient and capable the builder was at framing, context hygiene, loop-breaking, and verification.",
    },
  ],
  failures: [
    {
      failure: "First-time Google Sign-In blocked by Firestore null-resource rule dereference",
      diagnosis: "Initial firestore.rules evaluated `resource.data.isPublic == true` before `isOwner(userId)` on `/profiles/{userId}`, causing `getDoc` on a non-existent profile to throw PERMISSION_DENIED during first-login onboarding.",
      fix: "Ran an independent rules audit, split `allow get` and `allow list`, checked `isOwner(userId)` first with `resource != null && resource.data.get('isPublic', false) == true`, added `/handles/{handle}` uniqueness reservations, and verified a 5/5 audit score before releasing.",
    },
    {
      failure: "Next.js Cloud Run bundle included dev toolchains and home-directory dotfiles",
      diagnosis: "Initial workspace scan showed 809MB in node_modules (including build-only SWC/TypeScript devDependencies) plus VM home dotfiles.",
      fix: "Switched next.config.ts to plain JS next.config.mjs, added explicit exclusions to .gcloudignore, and pruned devDependencies before deploying.",
    },
  ],
  timeSpent: "1 evening",
  apiSpend: "$0/mo (Starter Tier sandbox)",
  scope: "Live production MVP · Google Sign-In + Firestore",
  verification: "Verified TypeScript (`tsc --noEmit`), Next.js production build (`next build`), ESLint on `firestore.rules`, independent security rules audits (iterated from 2/5 to 5/5), and live Google Sign-In + Cloud Run readiness checks.",
  hasEvals: true,
  sampleRawLog: `User: I want a site where people show off what they've built with AI, demonstrating competence using AI (tools, prompts, vendors, failures fixed) rather than just the end product. Keep no mandatory fields so publishing has zero friction.

User: Start with an interactive UI mockup first (clean Linear/GitHub notebook aesthetic for hiring managers), then build the real Next.js + TypeScript app with full Google Sign-In and a live hosted site.

User: Audit firestore.rules independently before releasing and fix the major null-resource getDoc bug on first sign-in plus unique handle reservations (/handles/{handle}) and dynamic OpenGraph cards.

User: Add a benchmark-style FluencyBench v0.1 evaluator that scrubs secrets client-side, classifies user turns, and penalizes verbose prompt theater.`,
};
