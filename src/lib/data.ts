import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "./firebase";
import {
  BuildBlueprint,
  BuilderProfile,
  BuildStatus,
  clampStr,
  NewBuildInput,
  sanitizeFailures,
  sanitizePrompts,
  sanitizeSessionReview,
  sanitizeStringArray,
  SessionReview,
  slugifyHandle,
  STATUS_OPTIONS,
} from "@/types/build";

const HANDLES_COL = "handles";
const PROFILES_COL = "profiles";
const BUILDS_COL = "builds";

function coerceStatus(raw: string | undefined): BuildStatus {
  if (raw && STATUS_OPTIONS.includes(raw as BuildStatus)) {
    return raw as BuildStatus;
  }
  return "Prototype";
}

function toIsoString(val: unknown): string {
  if (
    val &&
    typeof val === "object" &&
    "toDate" in val &&
    typeof (val as { toDate: unknown }).toDate === "function"
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return typeof val === "string" ? val : "";
}

function mapBuildDoc(id: string, data: Record<string, unknown>): BuildBlueprint {
  return {
    id,
    ownerId: String(data.ownerId || ""),
    ownerHandle: String(data.ownerHandle || "builder"),
    ownerName: String(data.ownerName || "Builder"),
    ownerRole: String(data.ownerRole || ""),
    isPublic: Boolean(data.isPublic),
    title: String(data.title || "Untitled Build"),
    tagline: String(data.tagline || ""),
    status: coerceStatus(String(data.status || "Prototype")),
    category: String(data.category || ""),
    liveUrl: String(data.liveUrl || ""),
    repoUrl: String(data.repoUrl || ""),
    coverImageUrl: String(data.coverImageUrl || ""),
    videoUrl: String(data.videoUrl || ""),
    goal: String(data.goal || ""),
    models: Array.isArray(data.models) ? data.models.map(String) : [],
    tools: Array.isArray(data.tools) ? data.tools.map(String) : [],
    vendors: Array.isArray(data.vendors) ? data.vendors.map(String) : [],
    stackRationale: String(data.stackRationale || ""),
    prompts: Array.isArray(data.prompts)
      ? (data.prompts as BuildBlueprint["prompts"])
      : [],
    failures: Array.isArray(data.failures)
      ? (data.failures as BuildBlueprint["failures"])
      : [],
    timeSpent: String(data.timeSpent || ""),
    apiSpend: String(data.apiSpend || ""),
    scope: String(data.scope || ""),
    verification: String(data.verification || ""),
    hasEvals: Boolean(data.hasEvals),
    sessionReview: sanitizeSessionReview(data.sessionReview as SessionReview | null | undefined),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapProfileDoc(uid: string, data: Record<string, unknown>): BuilderProfile {
  return {
    uid,
    handle: String(data.handle || slugifyHandle(String(data.displayName || uid.slice(0, 8)))),
    displayName: String(data.displayName || "Builder"),
    role: String(data.role || ""),
    location: String(data.location || ""),
    availability: String(data.availability || ""),
    openToWork: Boolean(data.openToWork),
    bio: String(data.bio || ""),
    githubUrl: String(data.githubUrl || ""),
    linkedinUrl: String(data.linkedinUrl || ""),
    websiteUrl: String(data.websiteUrl || ""),
    photoURL: String(data.photoURL || ""),
    isPublic: data.isPublic === undefined ? true : Boolean(data.isPublic),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export async function claimHandle(handle: string, uid: string): Promise<"claimed" | "owned" | "taken"> {
  const normalized = slugifyHandle(handle, `builder-${uid.slice(0, 6).toLowerCase()}`);
  const ref = doc(db, HANDLES_COL, normalized);
  const path = `${HANDLES_COL}/${normalized}`;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existingUid = String(snap.data().uid || "");
      return existingUid === uid ? "owned" : "taken";
    }
    await setDoc(ref, {
      uid,
      createdAt: serverTimestamp(),
    });
    return "claimed";
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function claimAvailableHandle(baseHandle: string, uid: string): Promise<string> {
  const base = slugifyHandle(baseHandle, `builder-${uid.slice(0, 6).toLowerCase()}`);
  const first = await claimHandle(base, uid);
  if (first === "claimed" || first === "owned") return base;

  const suffix = uid.slice(0, 6).toLowerCase();
  const fallback = `${base.slice(0, 32)}-${suffix}`;
  const second = await claimHandle(fallback, uid);
  if (second === "claimed" || second === "owned") return fallback;

  const unique = `builder-${uid.slice(0, 12).toLowerCase()}`;
  await claimHandle(unique, uid);
  return unique;
}

export async function fetchPublicBuilds(): Promise<BuildBlueprint[]> {
  try {
    const q = query(collection(db, BUILDS_COL), where("isPublic", "==", true));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapBuildDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, BUILDS_COL);
  }
}

export async function fetchMyBuilds(uid: string): Promise<BuildBlueprint[]> {
  try {
    const q = query(collection(db, BUILDS_COL), where("ownerId", "==", uid));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapBuildDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, BUILDS_COL);
  }
}

export async function fetchBuildById(buildId: string): Promise<BuildBlueprint | null> {
  const path = `${BUILDS_COL}/${buildId}`;
  try {
    const snap = await getDoc(doc(db, BUILDS_COL, buildId));
    if (!snap.exists()) return null;
    return mapBuildDoc(snap.id, snap.data() as Record<string, unknown>);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function fetchProfileByUid(uid: string): Promise<BuilderProfile | null> {
  const path = `${PROFILES_COL}/${uid}`;
  try {
    const snap = await getDoc(doc(db, PROFILES_COL, uid));
    if (!snap.exists()) return null;
    return mapProfileDoc(snap.id, snap.data() as Record<string, unknown>);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function fetchProfileByHandle(handle: string): Promise<BuilderProfile | null> {
  const normalized = handle.toLowerCase().trim();
  if (!/^[a-z0-9-]{1,40}$/.test(normalized)) return null;
  try {
    const handleSnap = await getDoc(doc(db, HANDLES_COL, normalized));
    if (handleSnap.exists()) {
      const uid = String(handleSnap.data().uid || "");
      if (uid) {
        try {
          const prof = await fetchProfileByUid(uid);
          if (prof) return prof;
        } catch {
          return null;
        }
      }
    }

    const q = query(collection(db, PROFILES_COL), where("isPublic", "==", true));
    const snap = await getDocs(q);
    const match = snap.docs.find(
      (d) => String(d.data().handle || "").toLowerCase() === normalized
    );
    if (!match) return null;
    return mapProfileDoc(match.id, match.data() as Record<string, unknown>);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, PROFILES_COL);
  }
}

export async function syncOwnedBuildsAttribution(
  uid: string,
  ownerHandle: string,
  ownerName: string,
  ownerRole: string
): Promise<void> {
  try {
    const q = query(collection(db, BUILDS_COL), where("ownerId", "==", uid));
    const snap = await getDocs(q);
    if (snap.empty) return;

    const batch = writeBatch(db);
    let dirty = 0;
    for (const d of snap.docs) {
      const data = d.data();
      if (
        data.ownerHandle !== ownerHandle ||
        data.ownerName !== ownerName ||
        data.ownerRole !== ownerRole ||
        data.coverImageUrl === undefined ||
        data.videoUrl === undefined ||
        data.sessionReview === undefined
      ) {
        batch.update(d.ref, {
          ownerHandle,
          ownerName,
          ownerRole,
          coverImageUrl: String(data.coverImageUrl || ""),
          videoUrl: String(data.videoUrl || ""),
          sessionReview: sanitizeSessionReview(data.sessionReview as SessionReview | null | undefined),
          updatedAt: serverTimestamp(),
        });
        dirty += 1;
      }
    }
    if (dirty > 0) {
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, BUILDS_COL);
  }
}

export async function saveProfile(
  uid: string,
  input: Omit<BuilderProfile, "uid" | "createdAt" | "updatedAt">,
  options?: { existingCreatedAt?: string; previousHandle?: string; autoFallbackHandle?: boolean }
): Promise<BuilderProfile> {
  const path = `${PROFILES_COL}/${uid}`;
  const nowIso = new Date().toISOString();
  const desiredHandle = slugifyHandle(
    input.handle || input.displayName,
    `builder-${uid.slice(0, 6).toLowerCase()}`
  );

  let finalHandle = desiredHandle;
  if (options?.autoFallbackHandle) {
    finalHandle = await claimAvailableHandle(desiredHandle, uid);
  } else {
    const status = await claimHandle(desiredHandle, uid);
    if (status === "taken") {
      throw new Error(`The handle @${desiredHandle} is already taken. Try a different handle.`);
    }
  }

  const mutableFields = {
    handle: finalHandle,
    displayName: clampStr(input.displayName, 80) || "Builder",
    role: clampStr(input.role, 120),
    location: clampStr(input.location, 80),
    availability: clampStr(input.availability, 140),
    openToWork: Boolean(input.openToWork),
    bio: clampStr(input.bio, 600),
    githubUrl: clampStr(input.githubUrl, 200),
    linkedinUrl: clampStr(input.linkedinUrl, 200),
    websiteUrl: clampStr(input.websiteUrl, 200),
    photoURL: clampStr(input.photoURL, 500),
    isPublic: Boolean(input.isPublic),
  };

  try {
    if (options?.existingCreatedAt) {
      await updateDoc(doc(db, PROFILES_COL, uid), {
        ...mutableFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, PROFILES_COL, uid), {
        uid,
        ...mutableFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (options?.previousHandle && options.previousHandle !== finalHandle) {
      try {
        await deleteDoc(doc(db, HANDLES_COL, options.previousHandle));
      } catch {
        // Ignore if old handle wasn't reserved yet
      }
    }

    if (options?.existingCreatedAt) {
      await syncOwnedBuildsAttribution(
        uid,
        mutableFields.handle,
        mutableFields.displayName,
        mutableFields.role
      );
    }

    return {
      uid,
      ...mutableFields,
      createdAt: options?.existingCreatedAt || nowIso,
      updatedAt: nowIso,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

function sanitizeBuildFields(uid: string, input: NewBuildInput) {
  return {
    ownerHandle: slugifyHandle(
      input.ownerHandle || input.ownerName,
      `builder-${uid.slice(0, 6).toLowerCase()}`
    ),
    ownerName: clampStr(input.ownerName, 80) || "Builder",
    ownerRole: clampStr(input.ownerRole, 120),
    isPublic: Boolean(input.isPublic),
    title: clampStr(input.title, 140) || "Untitled AI Build",
    tagline: clampStr(input.tagline, 240),
    status: coerceStatus(input.status),
    category: clampStr(input.category, 60),
    liveUrl: clampStr(input.liveUrl, 300),
    repoUrl: clampStr(input.repoUrl, 300),
    coverImageUrl: clampStr(input.coverImageUrl, 500),
    videoUrl: clampStr(input.videoUrl, 500),
    goal: clampStr(input.goal, 2500),
    models: sanitizeStringArray(input.models, 15, 60),
    tools: sanitizeStringArray(input.tools, 20, 60),
    vendors: sanitizeStringArray(input.vendors, 20, 60),
    stackRationale: clampStr(input.stackRationale, 2500),
    prompts: sanitizePrompts(input.prompts),
    failures: sanitizeFailures(input.failures),
    timeSpent: clampStr(input.timeSpent, 60),
    apiSpend: clampStr(input.apiSpend, 80),
    scope: clampStr(input.scope, 120),
    verification: clampStr(input.verification, 2500),
    hasEvals: Boolean(input.hasEvals),
    sessionReview: sanitizeSessionReview(input.sessionReview),
  };
}

export async function createBuild(uid: string, input: NewBuildInput): Promise<BuildBlueprint> {
  const nowIso = new Date().toISOString();
  const fields = sanitizeBuildFields(uid, input);
  try {
    const ref = await addDoc(collection(db, BUILDS_COL), {
      ownerId: uid,
      ...fields,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: ref.id,
      ownerId: uid,
      ...fields,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, BUILDS_COL);
  }
}

export async function updateBuild(
  buildId: string,
  uid: string,
  input: NewBuildInput,
  createdAt: string
): Promise<BuildBlueprint> {
  const path = `${BUILDS_COL}/${buildId}`;
  const nowIso = new Date().toISOString();
  const fields = sanitizeBuildFields(uid, input);
  try {
    await updateDoc(doc(db, BUILDS_COL, buildId), {
      ...fields,
      updatedAt: serverTimestamp(),
    });
    return {
      id: buildId,
      ownerId: uid,
      ...fields,
      createdAt,
      updatedAt: nowIso,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteBuild(buildId: string): Promise<void> {
  const path = `${BUILDS_COL}/${buildId}`;
  try {
    await deleteDoc(doc(db, BUILDS_COL, buildId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
