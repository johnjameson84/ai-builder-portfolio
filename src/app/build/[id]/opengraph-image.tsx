import { ImageResponse } from "next/og";
import { fetchPublicBuildServer } from "@/lib/publicFetch";
import { SITE_CONFIG } from "@/lib/siteConfig";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function BuildOpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const build = await fetchPublicBuildServer(id);

  const title = build?.title || "AI Build Blueprint";
  const tagline =
    build?.tagline ||
    "Documenting the exact AI models, coding agents, vendors, prompts, failures, and verification behind the build.";
  const author = build ? `${build.ownerName} (@${build.ownerHandle})` : SITE_CONFIG.name;
  const status = build?.status || "Blueprint";
  const tags = build
    ? [...build.models, ...build.tools, ...build.vendors].slice(0, 6)
    : ["Models", "Agents", "Prompts", "Evals"];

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
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                fontSize: "18px",
                color: "#2dd4bf",
                border: "1px solid #272a32",
                backgroundColor: "#14161a",
                borderRadius: "8px",
                padding: "8px 16px",
              }}
            >
              {status}
            </div>
            {build?.hasEvals && (
              <div
                style={{
                  fontSize: "18px",
                  color: "#4ade80",
                  border: "1px solid #272a32",
                  backgroundColor: "#14161a",
                  borderRadius: "8px",
                  padding: "8px 16px",
                }}
              >
                Automated Evals
              </div>
            )}
            {build?.fluencyScore !== null && build?.fluencyScore !== undefined && (
              <div
                style={{
                  fontSize: "18px",
                  color: "#f4f4f5",
                  border: "1px solid #272a32",
                  backgroundColor: "#1c1f25",
                  borderRadius: "8px",
                  padding: "8px 16px",
                }}
              >
                Fluency {build.fluencyScore.toFixed(1)}/5
              </div>
            )}
          </div>
        </div>

        {/* Main title + tagline + stack chips */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ fontSize: "52px", fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.15 }}>
            {title.length > 68 ? `${title.slice(0, 65)}...` : title}
          </div>
          <div style={{ fontSize: "24px", color: "#a1a1aa", lineHeight: 1.4, maxWidth: "980px" }}>
            {tagline.length > 155 ? `${tagline.slice(0, 152)}...` : tagline}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginTop: "6px" }}>
            {tags.map((tag) => (
              <div
                key={tag}
                style={{
                  fontSize: "18px",
                  color: "#f4f4f5",
                  backgroundColor: "#1c1f25",
                  border: "1px solid #272a32",
                  borderRadius: "6px",
                  padding: "6px 14px",
                }}
              >
                {tag}
              </div>
            ))}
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
            fontSize: "20px",
            color: "#a1a1aa",
          }}
        >
          <div>Built by {author}</div>
          <div>{build?.timeSpent ? `${build.timeSpent} · AI Build Blueprint` : "AI Build Blueprint"}</div>
        </div>
      </div>
    ),
    { ...size }
  );
}
