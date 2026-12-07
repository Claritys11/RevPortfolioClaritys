import { describe, expect, it } from "vitest";
import { generateMetadata } from "@/app/(site)/projects/[id]/page";
import { formatProjectFee, homeProjectStackItems, projectCardText, projectContextMetadata, projectCreativeWorkData, projectDetailLead, projectMetadataDescription, projectWorkLists } from "@/lib/project-content";
import type { ProjectItem } from "@/lib/types";

const legacyProject: ProjectItem = {
  id: "das-badung-interactive-flood-story-idn-times",
  title: "Legacy Project",
  description: "",
  imageUrl: "/assets/uploads/project.png",
  projectUrl: "https://github.com/example/repository",
  category: "Interactive Journalism",
  tags: ["React"],
};

describe("project card text", () => {
  it("prefers an explicit summary and never returns description markup", async () => {
    await expect(
      projectCardText({
        ...legacyProject,
        summary: " Explicit card summary ",
        descriptionFormat: "html",
        description: "<p>Body <script>alert(1)</script> text</p>",
      }),
    ).resolves.toBe("Explicit card summary");

    const derived = await projectCardText({
      ...legacyProject,
      descriptionFormat: "html",
      description: "<h2>Heading</h2><p>Body <strong>text</strong>.</p>",
    });
    expect(derived).toBe("Heading Body text.");
    expect(derived).not.toContain("<");
  });

  it("escapes legacy angle-bracket text instead of interpreting it as markup", async () => {
    await expect(
      projectCardText({ ...legacyProject, description: "Text <img src=x onerror=alert(1)> stays literal." }),
    ).resolves.toBe("Text <img src=x onerror=alert(1)> stays literal.");
  });

  it("preserves plain-text comparison symbols in explicit summaries", async () => {
    const summary = "Use generic <T> values below a threshold < 5 and > 1 for this synthetic case.";
    await expect(projectCardText({ ...legacyProject, summary })).resolves.toBe(summary);
    await expect(projectMetadataDescription({ ...legacyProject, summary })).resolves.toBe(summary);
  });

  it("removes HTML markup from explicit summaries before card or SEO output", async () => {
    const project = {
      ...legacyProject,
      summary: "<p>Explicit <strong>case study</strong> summary.</p>",
      description: "Long-form body remains separate.",
    };

    await expect(projectCardText(project)).resolves.toBe("Explicit case study summary.");
    await expect(projectMetadataDescription(project)).resolves.toBe("Explicit case study summary.");
  });
});

describe("type-aware project story lists", () => {
  it("never renders internal contributions on a legacy project without projectType", () => {
    const legacy = { ...legacyProject, internal: { contributions: ["Synthetic contribution"] }, external: { scope: ["Synthetic external scope"] } };
    expect(projectWorkLists(legacy)).toEqual({ scope: [], contributions: [] });
    expect(projectWorkLists({ ...legacy, projectType: "external" })).toEqual({ scope: ["Synthetic external scope"], contributions: [] });
    expect(projectWorkLists({ ...legacy, projectType: "internal" })).toEqual({ scope: [], contributions: ["Synthetic contribution"] });
  });
});

describe("home project stack payload", () => {
  it("passes only the client-visible stack fields and plain summary", async () => {
    const project = {
      ...legacyProject,
      projectType: "external" as const,
      descriptionFormat: "html" as const,
      description: "<p>Private long narrative</p>",
      summary: "Short stack summary",
      external: { client: "Synthetic Client", fee: { amount: 100, currency: "USD", publiclyVisible: true as const } },
      internal: { context: "school" as const, team: ["Synthetic Team"] },
      credits: [{ name: "Synthetic Credit" }],
      gallery: [{ src: "/assets/uploads/gallery.png", alt: "Synthetic image" }],
      links: [{ label: "Live", url: "https://example.test/project" }],
    };
    const result = await homeProjectStackItems([project]);

    expect(result).toEqual([{
      id: project.id,
      title: project.title,
      category: project.category,
      tags: project.tags,
      imageUrl: project.imageUrl,
      projectUrl: project.projectUrl,
      summary: "Short stack summary",
      projectType: "external",
    }]);
    expect(JSON.stringify(result)).not.toMatch(/Private long narrative|Synthetic Client|100|Synthetic Team|Synthetic Credit|gallery|links/i);
  });
});

describe("type-aware project metadata", () => {
  it("includes only populated fields from the active external branch", () => {
    const metadata = projectContextMetadata({
      ...legacyProject,
      projectType: "external",
      status: "completed",
      role: "Frontend developer",
      external: {
        client: "Synthetic Client",
        engagementType: "Commissioned",
        scope: ["Interactive visualization"],
        fee: { amount: 12345, currency: "USD", publiclyVisible: true },
      },
      internal: { context: "school", organization: "Synthetic School", achievements: ["Should stay private to internal type"] },
    });

    expect(metadata.map((item) => item.label)).toEqual(["Project type", "Status", "Role", "Client", "Engagement"]);
    expect(JSON.stringify(metadata)).not.toMatch(/fee|12345|Synthetic School|Should stay private/i);
  });

  it("includes only populated fields from the active internal branch and gracefully omits empty data", () => {
    const metadata = projectContextMetadata({
      ...legacyProject,
      projectType: "internal",
      status: null,
      external: { client: "Synthetic Client", fee: { amount: 12345, currency: "USD", publiclyVisible: true } },
      internal: {
        context: "competition",
        contextLabel: "Synthetic Competition",
        organization: "Synthetic   School",
        team: ["Synthetic team"],
        contributions: ["Built an accessible prototype"],
        achievements: [],
      },
    });

    expect(metadata.map((item) => item.label)).toEqual(["Project type", "Context", "Organization", "Team"]);
    expect(metadata.map((item) => item.value)).toEqual(["Internal project", "Synthetic Competition", "Synthetic School", "Synthetic team"]);
    expect(JSON.stringify(metadata)).not.toMatch(/Synthetic Client|12345|fee/i);
    expect(projectContextMetadata({ ...legacyProject, projectType: "external" })).toEqual([
      { label: "Project type", value: "External project" },
    ]);
    expect(projectContextMetadata({ ...legacyProject })).toEqual([]);
  });
});

describe("project fee formatting", () => {
  it("formats the public DAS fee in Indonesian Rupiah regardless of browser locale defaults", () => {
    expect(formatProjectFee({ amount: 1_000_000, currency: "IDR" }).replace(/\s+/g, " ")).toBe("Rp 1.000.000");
  });

  it("falls back to plain amount and currency for malformed persisted fee data", () => {
    expect(formatProjectFee({ amount: 100, currency: "DOLLAR" })).toContain("DOLLAR");
    expect(formatProjectFee({ amount: 100, currency: "USD" })).toContain("100");
  });
});

describe("project detail lead", () => {
  it("normalizes explicit markup summaries and avoids repeating the story opening", () => {
    expect(projectDetailLead({ summary: "<p>Short <strong>case study</strong> summary.</p>" }, "Long body narrative.")).toBe("Short case study summary.");
    expect(projectDetailLead({ summary: "<p>Body narrative.</p>" }, "Body narrative. More details.")).toBeNull();
    expect(projectDetailLead({}, "Body narrative.")).toBeNull();
  });
});

describe("project detail SEO projections", () => {
  it("uses safe plain text for SEO and JSON-LD without including fee or client data", async () => {
    const project: ProjectItem = {
      ...legacyProject,
      projectType: "external",
      descriptionFormat: "html",
      summary: "",
      description: '<h2>Overview</h2><p>Safe <strong>story</strong>.</p><script>leak()</script>',
      external: { client: "Synthetic Client", fee: { amount: 12345, currency: "USD", publiclyVisible: true } },
    };
    const description = await projectMetadataDescription(project);
    const structured = await projectCreativeWorkData(project);

    expect(description).toBe("Overview Safe story.");
    expect(structured).toMatchObject({ provider: { name: "Synthetic Client" } });
    expect(JSON.stringify({ description, structured })).not.toMatch(/12345|fee|<h2|<script/i);
  });
});

describe("project detail metadata", () => {
  it("keeps the canonical legacy route and produces plain-text metadata without a fee", async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ id: legacyProject.id }),
    });
    const serialized = JSON.stringify(metadata);

    expect(metadata.alternates?.canonical).toBe("/projects/das-badung-interactive-flood-story-idn-times");
    expect(metadata.description).not.toContain("<");
    expect(serialized).not.toMatch(/fee|12345|Synthetic Client/i);
  });
});
