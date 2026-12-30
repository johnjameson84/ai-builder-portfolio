import firebaseConfig from "../../firebase-applet-config.json";

type FsValue = {
  stringValue?: string;
  booleanValue?: boolean;
  doubleValue?: number;
  integerValue?: string;
  arrayValue?: { values?: FsValue[] };
  mapValue?: { fields?: Record<string, FsValue> };
};

type FsDoc = {
  fields?: Record<string, FsValue>;
};

function readStr(fields: Record<string, FsValue> | undefined, key: string): string {
  return fields?.[key]?.stringValue || "";
}

function readBool(fields: Record<string, FsValue> | undefined, key: string): boolean {
  return Boolean(fields?.[key]?.booleanValue);
}

function readNum(fields: Record<string, FsValue> | undefined, key: string): number | null {
  const v = fields?.[key];
  if (!v) return null;
  if (typeof v.doubleValue === "number") return v.doubleValue;
  if (typeof v.integerValue === "string") return Number(v.integerValue);
  return null;
}

function readStrArray(fields: Record<string, FsValue> | undefined, key: string): string[] {
  const vals = fields?.[key]?.arrayValue?.values;
  if (!Array.isArray(vals)) return [];
  return vals.map((v) => v.stringValue || "").filter(Boolean);
}

function firestoreDocUrl(path: string): string {
  const projectId = firebaseConfig.projectId;
  const dbId = firebaseConfig.firestoreDatabaseId;
  return `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${dbId}/documents/${path}`;
}

export interface PublicBuildMeta {
  title: string;
  tagline: string;
  status: string;
  ownerName: string;
  ownerHandle: string;
  models: string[];
  tools: string[];
  vendors: string[];
  hasEvals: boolean;
  timeSpent: string;
  fluencyScore: number | null;
}

export interface PublicProfileMeta {
  displayName: string;
  handle: string;
  role: string;
  bio: string;
  location: string;
  openToWork: boolean;
}

export async function fetchPublicBuildServer(buildId: string): Promise<PublicBuildMeta | null> {
  if (!buildId || !/^[a-zA-Z0-9_-]{4,128}$/.test(buildId)) return null;
  try {
    const res = await fetch(firestoreDocUrl(`builds/${encodeURIComponent(buildId)}`), {
      cache: "no-store",
    });
    if (!res.ok) return null;
    const doc = (await res.json()) as FsDoc;
    if (!readBool(doc.fields, "isPublic")) return null;
    const srFields = doc.fields?.sessionReview?.mapValue?.fields;
    return {
      title: readStr(doc.fields, "title") || "AI Build Blueprint",
      tagline: readStr(doc.fields, "tagline") || readStr(doc.fields, "goal").slice(0, 180),
      status: readStr(doc.fields, "status") || "Prototype",
      ownerName: readStr(doc.fields, "ownerName") || "Builder",
      ownerHandle: readStr(doc.fields, "ownerHandle") || "builder",
      models: readStrArray(doc.fields, "models"),
      tools: readStrArray(doc.fields, "tools"),
      vendors: readStrArray(doc.fields, "vendors"),
      hasEvals: readBool(doc.fields, "hasEvals"),
      timeSpent: readStr(doc.fields, "timeSpent"),
      fluencyScore: readNum(srFields, "overall"),
    };
  } catch {
    return null;
  }
}

export async function fetchPublicProfileServer(handle: string): Promise<PublicProfileMeta | null> {
  const normalized = handle.toLowerCase().trim();
  if (!normalized || !/^[a-z0-9-]{1,40}$/.test(normalized)) return null;
  try {
    const handleRes = await fetch(firestoreDocUrl(`handles/${encodeURIComponent(normalized)}`), {
      cache: "no-store",
    });
    if (!handleRes.ok) return null;
    const handleDoc = (await handleRes.json()) as FsDoc;
    const uid = readStr(handleDoc.fields, "uid");
    if (!uid) return null;

    const profRes = await fetch(firestoreDocUrl(`profiles/${encodeURIComponent(uid)}`), {
      cache: "no-store",
    });
    if (!profRes.ok) return null;
    const profDoc = (await profRes.json()) as FsDoc;
    if (!readBool(profDoc.fields, "isPublic")) return null;

    return {
      displayName: readStr(profDoc.fields, "displayName") || normalized,
      handle: readStr(profDoc.fields, "handle") || normalized,
      role: readStr(profDoc.fields, "role"),
      bio: readStr(profDoc.fields, "bio"),
      location: readStr(profDoc.fields, "location"),
      openToWork: readBool(profDoc.fields, "openToWork"),
    };
  } catch {
    return null;
  }
}
