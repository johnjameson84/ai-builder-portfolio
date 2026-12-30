export type BuildStatus = "Prototype" | "Internal Tool" | "Production" | "Experiment";

export type TurnMoveType = "brilliant" | "solid" | "inaccuracy" | "blunder" | "fluff";

export interface PromptArtifact {
  label: string;
  file: string;
  why: string;
  content: string;
}

export interface FailureEntry {
  failure: string;
  diagnosis: string;
  fix: string;
}

export interface SessionTurnReview {
  turn: number;
  move: TurnMoveType;
  prompt: string;
  rationale: string;
}

export interface SessionReview {
  rubricVersion: string;
  source: "local-heuristic" | "llm-judge";
  judgeModel: string;
  overall: number;
  axes: {
    framing: number;
    context: number;
    steering: number;
    verification: number;
    leverage: number;
  };
  turnsAnalyzed: number;
  loopsBroken: number;
  verificationTurns: number;
  fluffPenaltyApplied: boolean;
  redactedCount: number;
  evidence: string[];
  turnReview: SessionTurnReview[];
}

export interface BuilderProfile {
  uid: string;
  handle: string;
  displayName: string;
  role: string;
  location: string;
  availability: string;
  openToWork: boolean;
  bio: string;
  githubUrl: string;
  linkedinUrl: string;
  websiteUrl: string;
  photoURL: string;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BuildBlueprint {
  id: string;
  ownerId: string;
  ownerHandle: string;
  ownerName: string;
  ownerRole: string;
  isPublic: boolean;
  title: string;
  tagline: string;
  status: BuildStatus;
  category: string;
  liveUrl: string;
  repoUrl: string;
  coverImageUrl: string;
  videoUrl: string;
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
  sessionReview: SessionReview | null;
  createdAt: string;
  updatedAt: string;
}

export type NewBuildInput = Omit<BuildBlueprint, "id" | "ownerId" | "createdAt" | "updatedAt">;

export const STATUS_OPTIONS: BuildStatus[] = [
  "Prototype",
  "Internal Tool",
  "Production",
  "Experiment",
];

export const CATEGORY_OPTIONS: string[] = [
  "Agents & Workflows",
  "Web App",
  "Data & Analytics",
  "DevTools & Automation",
  "Document AI",
  "Internal Tool",
  "Other",
];

export const CHIP_SUGGESTIONS = {
  models: [
    "Claude 3.7 Sonnet",
    "Claude Opus",
    "Gemini 2.5 Pro",
    "Gemini 2.5 Flash",
    "GPT-4o",
    "GPT-4o-mini",
    "o3-mini",
    "Llama 3 / Ollama",
  ],
  tools: [
    "Cursor",
    "Claude Code",
    "Antigravity",
    "Windsurf",
    "MCP",
    "LangGraph",
    "Promptfoo",
    "n8n",
    "v0",
    "Lovable",
    "Bolt",
    "GitHub Actions",
  ],
  vendors: [
    "Next.js",
    "Vercel",
    "Supabase",
    "Firebase",
    "Google Cloud",
    "Postgres",
    "Cloudflare Workers",
    "Stripe",
    "Linear API",
    "Slack API",
  ],
};

export interface DocumentationSignal {
  filled: number;
  total: number;
  sections: {
    goal: boolean;
    stack: boolean;
    prompts: boolean;
    failures: boolean;
    verification: boolean;
  };
}

export function computeDocumentationSignal(
  b: Pick<
    BuildBlueprint,
    | "goal"
    | "models"
    | "tools"
    | "vendors"
    | "stackRationale"
    | "prompts"
    | "failures"
    | "timeSpent"
    | "apiSpend"
    | "verification"
  >
): DocumentationSignal {
  const goal = Boolean(b.goal?.trim());
  const stack = Boolean(
    b.models?.length || b.tools?.length || b.vendors?.length || b.stackRationale?.trim()
  );
  const prompts = Boolean(
    b.prompts?.some((p) => p.content?.trim() || p.why?.trim())
  );
  const failures = Boolean(
    b.failures?.some((f) => f.failure?.trim() || f.fix?.trim())
  );
  const verification = Boolean(
    b.verification?.trim() || b.timeSpent?.trim() || b.apiSpend?.trim()
  );

  const sections = { goal, stack, prompts, failures, verification };
  const filled = Object.values(sections).filter(Boolean).length;
  return { filled, total: 5, sections };
}

export function slugifyHandle(input: string, fallback = "builder"): string {
  const clean = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return clean || fallback;
}

export function clampStr(val: string | undefined, max: number): string {
  return (val || "").trim().slice(0, max);
}

export function clampScore(n: unknown): number {
  const num = Number(n);
  if (!Number.isFinite(num)) return 3.0;
  return Math.max(1.0, Math.min(5.0, Math.round(num * 10) / 10));
}

export function clampInt(n: unknown, min: number, max: number): number {
  const num = Math.round(Number(n));
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, num));
}

export function sanitizeStringArray(arr: string[] | undefined, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(arr)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of arr) {
    const clean = clampStr(raw, maxLen);
    if (clean && !seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase());
      out.push(clean);
      if (out.length >= maxItems) break;
    }
  }
  return out;
}

export function sanitizePrompts(prompts: PromptArtifact[] | undefined): PromptArtifact[] {
  if (!Array.isArray(prompts)) return [];
  return prompts
    .map((p) => ({
      label: clampStr(p.label, 100),
      file: clampStr(p.file, 120),
      why: clampStr(p.why, 400),
      content: (p.content || "").trim().slice(0, 6000),
    }))
    .filter((p) => p.content || p.why || p.label)
    .slice(0, 6);
}

export function sanitizeFailures(failures: FailureEntry[] | undefined): FailureEntry[] {
  if (!Array.isArray(failures)) return [];
  return failures
    .map((f) => ({
      failure: clampStr(f.failure, 300),
      diagnosis: clampStr(f.diagnosis, 1000),
      fix: clampStr(f.fix, 1500),
    }))
    .filter((f) => f.failure || f.diagnosis || f.fix)
    .slice(0, 6);
}

const VALID_MOVES: TurnMoveType[] = ["brilliant", "solid", "inaccuracy", "blunder", "fluff"];

export function sanitizeSessionReview(sr: SessionReview | null | undefined): SessionReview | null {
  if (!sr || typeof sr !== "object") return null;
  const axes = sr.axes || { framing: 3, context: 3, steering: 3, verification: 3, leverage: 3 };
  const framing = clampScore(axes.framing);
  const context = clampScore(axes.context);
  const steering = clampScore(axes.steering);
  const verification = clampScore(axes.verification);
  const leverage = clampScore(axes.leverage);

  const evidence = sanitizeStringArray(sr.evidence, 5, 280);
  const turnReview: SessionTurnReview[] = Array.isArray(sr.turnReview)
    ? sr.turnReview
        .slice(0, 12)
        .map((t, i) => ({
          turn: clampInt(t.turn ?? i + 1, 1, 500),
          move: VALID_MOVES.includes(t.move) ? t.move : "solid",
          prompt: clampStr(t.prompt, 600),
          rationale: clampStr(t.rationale, 300),
        }))
    : [];

  return {
    rubricVersion: clampStr(sr.rubricVersion, 20) || "0.1",
    source: sr.source === "llm-judge" ? "llm-judge" : "local-heuristic",
    judgeModel: clampStr(sr.judgeModel, 60) || "Local Heuristic v0.1",
    overall: clampScore(
      sr.overall ?? framing * 0.2 + context * 0.2 + steering * 0.25 + verification * 0.2 + leverage * 0.15
    ),
    axes: { framing, context, steering, verification, leverage },
    turnsAnalyzed: clampInt(sr.turnsAnalyzed || turnReview.length || 1, 1, 500),
    loopsBroken: clampInt(sr.loopsBroken ?? 0, 0, 100),
    verificationTurns: clampInt(sr.verificationTurns ?? 0, 0, 100),
    fluffPenaltyApplied: Boolean(sr.fluffPenaltyApplied),
    redactedCount: clampInt(sr.redactedCount ?? 0, 0, 500),
    evidence,
    turnReview,
  };
}

export function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
  } catch {
    return "";
  }
}
