import type { Metadata } from "next";
import { fetchPublicProfileServer } from "@/lib/publicFetch";
import { SITE_CONFIG } from "@/lib/siteConfig";
import { ProfileClient } from "./ProfileClient";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ handle: string }>;
}): Promise<Metadata> {
  const { handle } = await params;
  const profile = await fetchPublicProfileServer(handle);

  if (!profile) {
    return {
      title: `@${handle} — ${SITE_CONFIG.name}`,
      description: SITE_CONFIG.description,
    };
  }

  const title = `${profile.displayName}${profile.role ? ` — ${profile.role}` : ""} | ${SITE_CONFIG.name}`;
  const description =
    profile.bio ||
    `Explore ${profile.displayName}'s AI-assisted builds, models, coding agents, prompts, and verification notes.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "profile",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function BuilderProfilePage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  return <ProfileClient handle={handle} />;
}
