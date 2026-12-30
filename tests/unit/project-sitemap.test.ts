import { describe, expect, it, vi } from "vitest";

const data = vi.hoisted(() => ({
  projects: [{
    id: "synthetic-gallery-project",
    title: "Synthetic Gallery Project",
    description: "",
    imageUrl: "/assets/uploads/cover.png",
    projectUrl: null,
    category: "Synthetic",
    tags: [],
    gallery: [
      { src: "/assets/uploads/one.png", alt: "Synthetic image one" },
      { src: "https://claritys.web.id/assets/uploads/two.png", alt: "Synthetic image two" },
      { src: "https://external.example/image.png", alt: "External image" },
    ],
  }],
}));

vi.mock("@/lib/data/projects", () => ({ listProjects: async () => data.projects }));
vi.mock("@/lib/data/writeups", () => ({ listWriteups: async () => [] }));
vi.mock("@/lib/data/achievements", () => ({ listAchievements: async () => [] }));
vi.mock("@/lib/content", () => ({ listBlogPosts: () => [], getSiteConfig: async () => ({ trailingSlash: true }) }));
vi.mock("@/lib/site", () => ({ siteUrl: () => "https://claritys.web.id" }));

import sitemap from "@/app/sitemap";

describe("project gallery sitemap images", () => {
  it("includes first-party gallery images on the project collection and detail entries", async () => {
    const entries = await sitemap();
    const collection = entries.find((entry) => entry.url === "https://claritys.web.id/projects/");
    const detail = entries.find((entry) => entry.url === "https://claritys.web.id/projects/synthetic-gallery-project/");

    expect(collection?.images).toEqual([
      "https://claritys.web.id/assets/uploads/cover.png",
      "https://claritys.web.id/assets/uploads/one.png",
      "https://claritys.web.id/assets/uploads/two.png",
    ]);
    expect(detail?.images).toEqual(collection?.images);
  });
});
