import { describe, expect, it } from "vitest";
import { blogPost, blogPosts, publishedPosts } from "@/lib/blog";

const note = blogPost.parse({
  slug: "day-one", title: "Day one", topic: "Volunteering", summary: "", cover: "",
  date: "2026-12-12", updated: "2026-12-14T08:00:00.000Z", content: "<p>Hello</p>", status: "published",
});

describe("blog export", () => {
  it("omits drafts and sorts by post date", () => {
    const items = blogPosts.parse([note, { ...note, slug: "new", date: "2026-12-18" }, { ...note, slug: "private", status: "draft" }]);
    expect(publishedPosts(items).map((item) => item.slug)).toEqual(["new", "day-one"]);
  });
  it("rejects URL collisions and empty published posts", () => {
    expect(blogPosts.safeParse([note, note]).success).toBe(false);
    expect(blogPost.safeParse({ ...note, content: "<p></p>" }).success).toBe(false);
    expect(blogPost.safeParse({ ...note, slug: "../other" }).success).toBe(false);
  });
});
