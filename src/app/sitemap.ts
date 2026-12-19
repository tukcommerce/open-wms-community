import type { MetadataRoute } from "next";
import { getChannels, getPostsForSitemap } from "@/lib/data";
import { SITE_URL, channelHref, postHref } from "@/lib/site";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: "hourly", priority: 1 },
    { url: `${SITE_URL}/manual`, lastModified: now, changeFrequency: "weekly", priority: 0.95 },
    { url: `${SITE_URL}/recipes`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${SITE_URL}/guide`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
  ];

  let channelEntries: MetadataRoute.Sitemap = [];
  try {
    const channels = await getChannels();
    channelEntries = channels.map((c) => ({
      url: `${SITE_URL}${channelHref(c.slug)}`,
      lastModified: now,
      changeFrequency: "hourly" as const,
      priority: 0.8,
    }));
  } catch {
    channelEntries = [];
  }

  let postEntries: MetadataRoute.Sitemap = [];
  try {
    const posts = await getPostsForSitemap(500);
    postEntries = posts.map((p) => ({
      url: `${SITE_URL}${postHref(p.id)}`,
      lastModified: p.updated_at ? new Date(p.updated_at) : new Date(p.created_at),
      changeFrequency: "daily" as const,
      priority: p.kind === "recipe" ? 0.7 : 0.6,
    }));
  } catch {
    postEntries = [];
  }

  return [...staticEntries, ...channelEntries, ...postEntries];
}
