import type { Metadata } from "next";
import { fetchPublicBuildServer } from "@/lib/publicFetch";
import { SITE_CONFIG } from "@/lib/siteConfig";
import { BuildDetailClient } from "./BuildDetailClient";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const build = await fetchPublicBuildServer(id);

  if (!build) {
    return {
      title: `AI Build Blueprint | ${SITE_CONFIG.name}`,
      description: SITE_CONFIG.description,
    };
  }

  const stackSummary = [...build.models, ...build.tools].slice(0, 4).join(", ");
  const title = `${build.title} — by ${build.ownerName} | ${SITE_CONFIG.name}`;
  const description = [
    build.tagline,
    stackSummary ? `Stack: ${stackSummary}.` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return {
    title,
    description: description || SITE_CONFIG.description,
    openGraph: {
      title,
      description: description || SITE_CONFIG.description,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: description || SITE_CONFIG.description,
    },
  };
}

export default async function BuildDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <BuildDetailClient id={id} />;
}
