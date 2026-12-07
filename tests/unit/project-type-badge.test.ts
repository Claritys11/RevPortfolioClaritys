import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

async function renderBadge(type?: "internal" | "external") {
  const loaded = await import("@/components/site/project-type-badge").catch(() => null);
  expect(loaded?.ProjectTypeBadge).toBeTypeOf("function");
  if (!loaded) throw new Error("Project type badge is unavailable");
  return renderToStaticMarkup(createElement(loaded.ProjectTypeBadge, { type }));
}

describe("ProjectTypeBadge", () => {
  it("renders the explicit internal type badge", async () => {
    const html = await renderBadge("internal");

    expect(html).toContain("project-type-badge");
    expect(html).toContain("Internal project");
  });

  it("renders the explicit external type badge", async () => {
    const html = await renderBadge("external");

    expect(html).toContain("project-type-badge");
    expect(html).toContain("External project");
  });

  it("renders nothing for a legacy project without a type", async () => {
    const html = await renderBadge();

    expect(html).toBe("");
  });
});
