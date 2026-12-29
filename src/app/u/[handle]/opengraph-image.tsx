import { ImageResponse } from "next/og";
import { fetchPublicProfileServer } from "@/lib/publicFetch";
import { SITE_CONFIG } from "@/lib/siteConfig";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function ProfileOpenGraphImage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  const profile = await fetchPublicProfileServer(handle);

  const name = profile?.displayName || `@${handle}`;
  const role = profile?.role || "AI Builder Portfolio";
  const bio =
    profile?.bio ||
    "Documenting the models, coding agents, vendors, prompts, failures, and verification behind shipped AI projects.";
  const initials = name
    .replace(/^@/, "")
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0c0d10",
          color: "#f4f4f5",
          padding: "56px 64px",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top bar */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "42px",
                height: "42px",
                borderRadius: "8px",
                backgroundColor: "#f4f4f5",
                color: "#0c0d10",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 700,
                fontSize: "18px",
              }}
            >
              {SITE_CONFIG.mark}
            </div>
            <div style={{ fontSize: "22px", fontWeight: 600 }}>{SITE_CONFIG.name}</div>
          </div>
          <div
            style={{
              fontSize: "18px",
              color: "#a1a1aa",
              border: "1px solid #272a32",
              borderRadius: "8px",
              padding: "8px 16px",
            }}
          >
            /u/{profile?.handle || handle}
          </div>
        </div>

        {/* Center content */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "24px" }}>
            <div
              style={{
                width: "84px",
                height: "84px",
                borderRadius: "14px",
                backgroundColor: "#1c1f25",
                border: "1px solid #272a32",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "32px",
                fontWeight: 700,
              }}
            >
              {initials || "B"}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <div style={{ fontSize: "52px", fontWeight: 700, letterSpacing: "-0.02em" }}>
                {name}
              </div>
              <div style={{ fontSize: "26px", color: "#2dd4bf" }}>{role}</div>
            </div>
          </div>

          <div
            style={{
              fontSize: "24px",
              color: "#a1a1aa",
              lineHeight: 1.45,
              maxWidth: "960px",
            }}
          >
            {bio.length > 170 ? `${bio.slice(0, 167)}...` : bio}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid #272a32",
            paddingTop: "24px",
            fontSize: "18px",
            color: "#a1a1aa",
          }}
        >
          <div>Stack · Prompts · Failures Fixed · Evals</div>
          <div style={{ color: profile?.openToWork ? "#4ade80" : "#a1a1aa" }}>
            {profile?.openToWork ? "● Open to roles & collaborations" : SITE_CONFIG.tagline}
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
