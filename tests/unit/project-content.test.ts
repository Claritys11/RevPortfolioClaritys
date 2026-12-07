import { describe, expect, it } from "vitest";
import { listProjects } from "@/lib/content";
import type { ProjectInternalContext, ProjectItem, ProjectType } from "@/lib/types";

type ProjectFixture = Record<string, unknown> & {
  id: string;
  title: string;
  description: string;
  imageUrl: string | null;
  projectUrl: string | null;
  category: string;
  tags: string[];
};

function project(patch: Partial<ProjectFixture>): ProjectFixture {
  return {
    id: "synthetic-project",
    title: "Synthetic Project",
    description: "",
    imageUrl: null,
    projectUrl: null,
    category: "Synthetic",
    tags: [],
    ...patch,
  };
}

async function projectDescriptionContent(input: ProjectFixture) {
  const loaded = await import("@/lib/project-content").catch(() => null);
  expect(loaded?.projectDescriptionContent).toBeTypeOf("function");
  if (!loaded) throw new Error("Project content helper is unavailable");
  return loaded.projectDescriptionContent(input as unknown as ProjectItem);
}

type LoadedProjectSchema = {
  safeParse: (input: unknown) =>
    | { success: true; data: { external?: { fee?: unknown } } }
    | { success: false; data?: undefined };
};

async function projectSchema(): Promise<LoadedProjectSchema> {
  const content = await import("@/lib/content");
  const schema = Reflect.get(content, "projectSchema") as LoadedProjectSchema | undefined;
  expect(schema).toBeDefined();
  if (!schema) throw new Error("Project schema is unavailable");
  return schema;
}

const legacyProject = {
  id: "synthetic-project",
  title: "Synthetic Project",
  description: "",
  imageUrl: null,
  projectUrl: null,
  category: "Synthetic",
  tags: [],
};

const typedProject = {
  ...legacyProject,
  projectType: "external",
  status: "completed",
  summary: "Short summary",
  descriptionFormat: "html",
  external: { client: "Synthetic Client", fee: { amount: 123, currency: "USD", publiclyVisible: true } },
  technologies: ["TypeScript"],
  deliverables: ["Synthetic deliverable"],
};

describe("project schema compatibility", () => {
  it("keeps the DAS case-study title and public fee and uses the new portfolio homepage cover", async () => {
    const projects = await listProjects();
    const das = projects.find((item) => item.id === "das-badung-interactive-flood-story-idn-times");
    const portfolio = projects.find((item) => item.id === "personal-portfolio-website-development");

    expect(das?.title).toBe("DAS Badung — Interactive Flood Story");
    expect(das?.role).toBe("Desain Support");
    expect(das?.external?.fee).toEqual({ amount: 1_000_000, currency: "IDR", publiclyVisible: true });
    expect(das?.description).toContain("My credited role");
    expect(portfolio?.imageUrl).toBe("/assets/uploads/personal-portfolio-home-2026-12-07.png");
  });

  it("keeps every current project description populated and links the portfolio to its canonical repositories", async () => {
    const projects = await listProjects();
    const portfolio = projects.find((item) => item.id === "personal-portfolio-website-development");

    expect(projects.filter((item) => !item.description.trim()).map((item) => item.id)).toEqual([]);
    expect(portfolio?.projectUrl).toBe("https://github.com/Claritys11/RevPortfolioClaritys");
    expect(portfolio?.links).toEqual(expect.arrayContaining([
      { label: "Companion editor repository", url: "https://github.com/Claritys11/RevPortfolioClaritysEditor" },
    ]));
  });

  it("assigns an explicit project type to all current records without changing their order", async () => {
    const projects = await listProjects();
    const expected: Array<{
      id: string;
      projectType: ProjectType;
      context?: ProjectInternalContext;
      contextLabel?: string | null;
    }> = [
      { id: "das-badung-interactive-flood-story-idn-times", projectType: "external" },
      { id: "cachyos-niri-daily-driver-linux-desktop", projectType: "internal", context: "personal", contextLabel: "Personal Linux desktop" },
      { id: "mic-bot-class-accountability-bot", projectType: "internal", context: "competition" },
      { id: "islet-dynamic-island-for-linux", projectType: "internal", context: "open-source" },
      { id: "homelab-self-hosted-deployment-platform", projectType: "internal", context: "personal", contextLabel: "Personal homelab project" },
      { id: "orbit-bioenergy-impact-tracker", projectType: "internal", context: "competition", contextLabel: "JA WE Challenge 2026" },
      { id: "internext-xi-international-class-hub", projectType: "internal", context: "school", contextLabel: "Class hub" },
      { id: "e-pilketos-school-council-e-voting", projectType: "internal", context: "school", contextLabel: "School council election" },
      { id: "panduan-kuliah-luar-negeri-beasiswa-fully-funded-untuk-siswa-indonesia", projectType: "internal", context: "research", contextLabel: "University and scholarship research" },
      { id: "devsecops-dashboard", projectType: "internal", context: "personal", contextLabel: "Personal homelab project" },
      { id: "challenge-ctf-forensic-quasso-tv", projectType: "internal" },
      { id: "personal-portfolio-website-development", projectType: "internal", context: "personal", contextLabel: "Personal project" },
    ];

    expect(projects.map((item) => item.id)).toEqual(expected.map((item) => item.id));
    projects.forEach((item, index) => {
      expect(item.projectType).toBe(expected[index].projectType);
      if (expected[index].context !== undefined) expect(item.internal?.context).toBe(expected[index].context);
      if (expected[index].contextLabel !== undefined) expect(item.internal?.contextLabel).toBe(expected[index].contextLabel);
    });
    const forensic = projects[indexOf("challenge-ctf-forensic-quasso-tv")];
    expect(forensic.internal?.context).toBeUndefined();
    expect(forensic).not.toHaveProperty("external");
    expect(projects.every((item) => item.projectUrl === null || /^https?:\/\//i.test(item.projectUrl))).toBe(true);

    function indexOf(id: string) {
      return projects.findIndex((item) => item.id === id);
    }
  });

  it("still accepts a synthetic legacy project without projectType", async () => {
    const schema = await projectSchema();
    const parsed = schema.safeParse(legacyProject);

    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data).not.toHaveProperty("projectType");
  });

  it("accepts typed project metadata and rejects invalid types and hidden fees", async () => {
    const schema = await projectSchema();
    if (!schema) return;

    expect(schema.safeParse(typedProject).success).toBe(true);
    const unsupportedCurrency = schema.safeParse({ ...typedProject, external: { fee: { amount: 100, currency: "ABC", publiclyVisible: true } } });
    expect(unsupportedCurrency.success).toBe(true);
    if (unsupportedCurrency.success) expect(unsupportedCurrency.data.external?.fee).toBeNull();
    const preexistingHiddenFee = schema.safeParse({ ...typedProject, external: { fee: { amount: 100, currency: "USD", publiclyVisible: false } } });
    expect(preexistingHiddenFee.success).toBe(true);
    if (preexistingHiddenFee.success) expect(preexistingHiddenFee.data.external?.fee).toBeNull();
    expect(schema.safeParse({ ...typedProject, projectUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(schema.safeParse({ ...typedProject, projectUrl: "/relative/project" }).success).toBe(false);
    expect(schema.safeParse({ ...typedProject, links: [{ label: "Unsafe", url: "javascript:alert(1)" }] }).success).toBe(false);
    expect(schema.safeParse({ ...typedProject, gallery: [{ src: "javascript:alert(1)", alt: "Unsafe" }] }).success).toBe(false);
    expect(schema.safeParse({ ...typedProject, gallery: [{ src: "/assets/uploads/project.png", alt: " " }] }).success).toBe(false);
    const malformedFee = schema.safeParse({ ...typedProject, external: { fee: { amount: 100, currency: "DOLLAR", publiclyVisible: true } } });
    expect(malformedFee.success).toBe(true);
    if (malformedFee.success) expect(malformedFee.data.external?.fee).toBeNull();
    expect(schema.safeParse({ ...typedProject, projectType: "client" }).success).toBe(false);
    const hiddenFee = schema.safeParse({
      ...typedProject,
      external: { ...typedProject.external, fee: { ...typedProject.external.fee, publiclyVisible: false } },
    });
    expect(hiddenFee.success).toBe(true);
    if (hiddenFee.success) expect(hiddenFee.data.external?.fee).toBeNull();
  });
});

describe("projectDescriptionContent", () => {
  it("escapes legacy plain text without parsing angle brackets as HTML", async () => {
    const result = await projectDescriptionContent(
      project({
        description: 'Before <img src=x onerror=alert(1)> after\n\nSecond & stays text.',
      }),
    );

    expect(result.html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(result.html).not.toMatch(/<img\b/i);
    expect(result.plainText).toBe("Before <img src=x onerror=alert(1)> after Second & stays text.");
    expect(result.summary).toBe(result.plainText);
  });

  it("sanitizes marked HTML while preserving safe formatting, links, images, and code", async () => {
    const result = await projectDescriptionContent(
      project({
        descriptionFormat: "html",
        description:
          '<h2 onclick="alert(1)">Overview</h2><p>Safe <strong>text</strong> and <a href="javascript:alert(1)">unsafe</a> <a href="https://example.test/project">link</a>.</p><ul><li>One</li></ul><img src="/assets/uploads/project.png" alt="Project screenshot" onerror="alert(1)"><pre><code class="language-ts">const x = 1;</code></pre><script>alert(1)</script><iframe src="https://example.test/embed"></iframe>',
      }),
    );

    expect(result.html).toContain('<h2 id="overview">Overview</h2>');
    expect(result.html).toContain("<strong>text</strong>");
    expect(result.html).toContain('href="https://example.test/project" rel="noopener noreferrer" target="_blank"');
    expect(result.html).toContain('src="/assets/uploads/project.png"');
    expect(result.html).toContain('alt="Project screenshot"');
    expect(result.html).toContain('loading="lazy"');
    expect(result.html).toContain('<code class="language-ts">const x = 1;</code>');
    expect(result.html).not.toMatch(/<script|onclick|onerror|javascript:|<iframe/i);
    expect(result.plainText).toContain("Overview Safe text and unsafe link. One const x = 1;");
    expect(result.plainText).not.toContain("<");
  });

  it("adds a descriptive alt fallback to rich project images without one", async () => {
    const result = await projectDescriptionContent(project({
      descriptionFormat: "html",
      description: '<p>Story</p><img src="/assets/uploads/first.png"><img src="/assets/uploads/second.png" alt="">',
    }));

    expect(result.html).toContain('alt="Synthetic Project — figure 1"');
    expect(result.html).toContain('alt="Synthetic Project — figure 2"');
  });

  it("derives a whitespace-normalized summary at a word boundary near 180 characters", async () => {
    const longText = `${"alpha ".repeat(45)}\n\nbeta\t gamma`;
    const result = await projectDescriptionContent(
      project({ descriptionFormat: "html", description: `<p>${longText}</p>` }),
    );

    expect(result.plainText).toBe(`${"alpha ".repeat(45)}beta gamma`);
    expect(result.summary).toBe(`${"alpha ".repeat(28)}alpha…`);
    expect(result.summary.length).toBeLessThanOrEqual(180);
    expect(result.summary.endsWith("alpha…")).toBe(true);
    expect(result.summary).not.toContain("<p");
  });

  it("returns explicit summary before deriving one from description content", async () => {
    const result = await projectDescriptionContent(
      project({
        summary: "  Explicit plain summary.  ",
        descriptionFormat: "html",
        description: "<p>Long body text.</p>",
      }),
    );

    expect(result.summary).toBe("Explicit plain summary.");
    expect(result.plainText).toBe("Long body text.");
  });

  it("strips markup from explicit summaries without treating it as rich HTML", async () => {
    const result = await projectDescriptionContent(
      project({ summary: "<p>Explicit <strong>case study</strong> summary.</p>", description: "Long body." }),
    );

    expect(result.summary).toBe("Explicit case study summary.");
    expect(result.summary).not.toContain("<");
  });

  it("returns empty projections for empty legacy and HTML descriptions", async () => {
    await expect(projectDescriptionContent(project({ description: " \n\n " }))).resolves.toEqual({
      html: "",
      plainText: "",
      summary: "",
    });
    await expect(
      projectDescriptionContent(project({ descriptionFormat: "html", description: "<script>alert(1)</script>" })),
    ).resolves.toEqual({ html: "", plainText: "", summary: "" });
  });
});
