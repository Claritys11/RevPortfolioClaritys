import type { MetadataRoute } from "next";
import { listAchievements } from "@/lib/data/achievements";
import { listProjects } from "@/lib/data/projects";
import { listWriteups } from "@/lib/data/writeups";
import { listBlogPosts, getSiteConfig } from "@/lib/content";
import { siteUrl } from "@/lib/site";

export const dynamic = "force-static";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const site = await getSiteConfig();
  const route = (pathname: string) => {
    const clean = pathname.startsWith("/") ? pathname : "/" + pathname;
    const normalized = clean.replace(/\/{2,}/g, "/");
    if (normalized === "/") return `${base}/`;
    return base + (site.trailingSlash ? normalized.replace(/\/$/, "") + "/" : normalized.replace(/\/$/, ""));
  };
  const [writeups, projects, achievements] = await Promise.all([listWriteups(), listProjects(), listAchievements()]);
  const posts = listBlogPosts();
  const latest = writeups.map((w) => w.updated).sort().at(-1);
  const now = new Date().toISOString();
  const mod = (value?: string | null) => {
    if (!value) return latest ?? now;
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return latest ?? now;
    // A future lastmod makes Search Console ignore the entry.
    return parsed.toISOString() > now ? now : parsed.toISOString();
  };
  // Sitemap images must be first-party and reachable; external hotlinks (e.g. GIF hosts)
  // can cause a "temporary processing error" in Search Console.
  const baseOrigin = new URL(base).origin;
  const abs = (u: string | null) => {
    if (!u || u.startsWith("data:")) return null;
    if (/^https?:\/\//i.test(u)) {
      try {
        const parsed = new URL(u);
        return parsed.origin === baseOrigin ? parsed.toString() : null;
      } catch {
        return null;
      }
    }
    if (!u.startsWith("/")) return null;
    return `${base}${u}`;
  };
  const images = (list: (string | null)[]) => list.map(abs).filter((u): u is string => !!u);
  const projectImages = (project: Awaited<ReturnType<typeof listProjects>>[number]) =>
    images([project.imageUrl, ...(project.gallery ?? []).map((image) => image.src)]);

  return [
    { url: route("/"), lastModified: mod(latest), changeFrequency: "weekly", priority: 1 },
    { url: route("/blog"), lastModified: mod(posts.map((post) => post.updated).sort().at(-1)) },
    ...posts.map((post) => ({
      url: route("/blog/" + post.slug), lastModified: mod(post.updated), images: images([post.cover]),
    })),
    { url: route("/writeups"), lastModified: mod(latest), changeFrequency: "weekly", priority: 0.9 },
    { url: route("/projects"), lastModified: mod(latest), changeFrequency: "monthly", priority: 0.7, images: images(projects.flatMap((project) => [project.imageUrl, ...(project.gallery ?? []).map((image) => image.src)])) },
    { url: route("/links"), lastModified: mod(latest), changeFrequency: "monthly", priority: 0.5 },
    { url: route("/achievements"), lastModified: mod(achievements.map((a) => a.date).sort().at(-1) ?? latest), changeFrequency: "monthly", priority: 0.6, images: images(achievements.map((a) => a.imageUrl)).slice(0, 50) },
    { url: route("/about"), lastModified: mod(latest), changeFrequency: "monthly", priority: 0.8 },
    ...projects.map((project) => ({
      url: route(`/projects/${encodeURIComponent(project.id)}`),
      lastModified: mod(latest),
      changeFrequency: "monthly" as const,
      priority: 0.6,
      images: projectImages(project),
    })),
    ...writeups.map((w) => ({
      url: route(w.href),
      lastModified: mod(w.updated),
      changeFrequency: "yearly" as const,
      priority: w.category === "Pwn" ? 0.8 : 0.7,
      images: images([w.cover]),
    })),
  ];
}
