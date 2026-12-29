export interface VideoEmbedInfo {
  provider: "youtube" | "loom" | "vimeo" | "link";
  embedUrl?: string;
  originalUrl: string;
}

export function isSafeHttpUrl(raw: string | undefined): boolean {
  if (!raw) return false;
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export function parseVideoEmbed(raw: string | undefined): VideoEmbedInfo | null {
  if (!raw || !isSafeHttpUrl(raw)) return null;
  const trimmed = raw.trim();
  try {
    const u = new URL(trimmed);
    const host = u.hostname.replace(/^www\./, "").toLowerCase();

    // YouTube: youtube.com/watch?v=ID, youtu.be/ID, youtube.com/shorts/ID, youtube.com/embed/ID
    if (host === "youtube.com" || host === "m.youtube.com") {
      const v = u.searchParams.get("v");
      if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) {
        return {
          provider: "youtube",
          embedUrl: `https://www.youtube-nocookie.com/embed/${v}`,
          originalUrl: trimmed,
        };
      }
      const match = u.pathname.match(/^\/(shorts|embed)\/([a-zA-Z0-9_-]{6,20})/);
      if (match) {
        return {
          provider: "youtube",
          embedUrl: `https://www.youtube-nocookie.com/embed/${match[2]}`,
          originalUrl: trimmed,
        };
      }
    }
    if (host === "youtu.be") {
      const id = u.pathname.replace(/^\/+/, "").split("/")[0];
      if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
        return {
          provider: "youtube",
          embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
          originalUrl: trimmed,
        };
      }
    }

    // Loom: loom.com/share/ID or loom.com/embed/ID
    if (host === "loom.com") {
      const match = u.pathname.match(/^\/(share|embed)\/([a-zA-Z0-9]{10,64})/);
      if (match) {
        return {
          provider: "loom",
          embedUrl: `https://www.loom.com/embed/${match[2]}`,
          originalUrl: trimmed,
        };
      }
    }

    // Vimeo: vimeo.com/123456789
    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const match = u.pathname.match(/\/(?:video\/)?(\d{5,15})/);
      if (match) {
        return {
          provider: "vimeo",
          embedUrl: `https://player.vimeo.com/video/${match[1]}`,
          originalUrl: trimmed,
        };
      }
    }

    return { provider: "link", originalUrl: trimmed };
  } catch {
    return null;
  }
}
