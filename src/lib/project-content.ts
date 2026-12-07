import type { Element, Root, RootContent } from "hast";
import rehypeParse from "rehype-parse";
import rehypeSanitize, { defaultSchema, type Options as SanitizeSchema } from "rehype-sanitize";
import rehypeSlug from "rehype-slug";
import rehypeStringify from "rehype-stringify";
import { unified } from "unified";
import { visit } from "unist-util-visit";
import { withBasePath } from "@/lib/base-path";
import type { ProjectItem } from "@/lib/types";

const sanitizeSchema: SanitizeSchema = {
  ...defaultSchema,
  clobberPrefix: "",
  attributes: {
    ...defaultSchema.attributes,
    code: [...(defaultSchema.attributes?.code ?? []), ["className", /^language-[\w+#-]+$/]],
    img: ["src", "alt", "title", "width", "height"],
    td: ["colSpan", "rowSpan"],
    th: ["colSpan", "rowSpan"],
  },
};

function demoteHeadings() {
  return (tree: Root) =>
    visit(tree, "element", (node: Element) => {
      if (node.tagName === "h1") node.tagName = "h2";
    });
}

function externalLinks() {
  return (tree: Root) =>
    visit(tree, "element", (node: Element) => {
      if (node.tagName !== "a") return;
      const href = String(node.properties?.href ?? "");
      if (/^https?:\/\//i.test(href)) {
        node.properties = { ...node.properties, rel: ["noopener", "noreferrer"], target: "_blank" };
      }
    });
}

function basePathUrls() {
  return (tree: Root) =>
    visit(tree, "element", (node: Element) => {
      for (const key of ["src", "href", "poster"] as const) {
        const value = node.properties?.[key];
        if (typeof value === "string") {
          const prefixed = withBasePath(value);
          if (prefixed) node.properties = { ...node.properties, [key]: prefixed };
        }
      }
    });
}

function lazyImages(title: string) {
  return (tree: Root) => {
    let index = 0;
    visit(tree, "element", (node: Element) => {
      if (node.tagName !== "img") return;
      index += 1;
      const alt = String(node.properties?.alt ?? "").trim();
      node.properties = {
        ...node.properties,
        alt: alt || `${title} — figure ${index}`,
        loading: "lazy",
        fetchPriority: "low",
        decoding: "async",
      };
    });
  };
}

const BLOCK_ELEMENTS = new Set(["address", "article", "blockquote", "div", "h1", "h2", "h3", "h4", "h5", "h6", "li", "ol", "p", "pre", "section", "table", "ul"]);

function plainTextWithBlockSpacing(node: Root | RootContent): string {
  if (node.type === "text") return node.value;
  if (node.type !== "root" && node.type !== "element") return "";
  const body = node.children.map(plainTextWithBlockSpacing).join("");
  return node.type === "element" && BLOCK_ELEMENTS.has(node.tagName) ? `${body} ` : body;
}

async function sanitizeHtml(input: string, title: string): Promise<{ html: string; plainText: string }> {
  let plainText = "";
  const collect = () => (tree: Root) => {
    plainText = plainTextWithBlockSpacing(tree);
  };
  const localProcessor = unified()
    .use(rehypeParse, { fragment: true })
    .use(demoteHeadings)
    .use(rehypeSanitize, sanitizeSchema)
    .use(rehypeSlug)
    .use(externalLinks)
    .use(basePathUrls)
    .use(lazyImages, title)
    .use(collect)
    .use(rehypeStringify);
  const file = await localProcessor.process(input);
  return {
    html: String(file).trim(),
    plainText: normalizeWhitespace(plainText),
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

const summaryHtmlTags = "a|abbr|address|article|aside|b|blockquote|br|caption|code|dd|del|details|div|dl|dt|em|figcaption|figure|footer|h[1-6]|header|hr|i|img|ins|li|main|mark|ol|p|pre|q|s|section|small|span|strong|sub|summary|sup|table|tbody|td|tfoot|th|thead|time|tr|u|ul";
const summaryHtmlTagPattern = new RegExp(`<\\/?(?:${summaryHtmlTags})(?=\\s|\\/?>)[^>]*>`, "gi");

function normalizeSummaryText(value: string): string {
  const withoutScripts = value
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, " ");
  return normalizeWhitespace(withoutScripts.replace(summaryHtmlTagPattern, " "));
}

function truncateAtWordBoundary(text: string, max = 180): string {
  if (text.length <= max) return text;
  const limit = Math.max(0, max - 1);
  const cut = text.slice(0, limit);
  const boundary = cut.lastIndexOf(" ");
  const candidate = boundary > 0 ? cut.slice(0, boundary) : cut;
  return `${candidate.replace(/[\s,.;:—-]+$/, "")}…`;
}

function legacyPlainTextHtml(description: string): { html: string; plainText: string } {
  const normalized = normalizeWhitespace(description);
  if (!normalized) return { html: "", plainText: "" };
  const paragraphs = description
    .split(/\n\s*\n/)
    .map((part) => normalizeWhitespace(part))
    .filter(Boolean);
  const source = paragraphs.length ? paragraphs : [normalized];
  return {
    html: source.map((part) => `<p>${escapeHtml(part)}</p>`).join(""),
    plainText: normalized,
  };
}

type ProjectDescriptionInput = Pick<ProjectItem, "description" | "descriptionFormat"> & Partial<Pick<ProjectItem, "summary" | "title">>;
export type ProjectContextDatum = { label: string; value: string };

export function formatProjectFee(fee: { amount: number; currency: string }): string {
  try {
    return new Intl.NumberFormat("id-ID", { style: "currency", currency: fee.currency }).format(fee.amount);
  } catch {
    return `${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(fee.amount)} ${fee.currency}`;
  }
}

function cleanValue(value: string | null | undefined): string | null {
  const cleaned = value?.replace(/\s+/g, " ").trim();
  return cleaned || null;
}

function cleanList(values: string[] | undefined): string[] {
  return (values ?? []).map((value) => cleanValue(value)).filter((value): value is string => !!value);
}

function statusLabel(status: ProjectItem["status"]): string | null {
  if (!status) return null;
  return status[0].toUpperCase() + status.slice(1);
}

function contextLabel(project: ProjectItem): string | null {
  const explicit = cleanValue(project.internal?.contextLabel);
  if (explicit) return explicit;
  const context = project.internal?.context;
  if (!context) return null;
  return context === "open-source" ? "Open source" : context[0].toUpperCase() + context.slice(1);
}

export function projectWorkLists(project: ProjectItem): { scope: string[]; contributions: string[] } {
  return {
    scope: project.projectType === "external" ? cleanList(project.external?.scope) : [],
    contributions: project.projectType === "internal" ? cleanList(project.internal?.contributions) : [],
  };
}

export async function homeProjectStackItems(projects: ProjectItem[]) {
  return Promise.all(projects.slice(0, 6).map(async (project) => ({
    id: project.id,
    title: project.title,
    category: project.category,
    tags: project.tags,
    imageUrl: project.imageUrl,
    projectUrl: project.projectUrl,
    projectType: project.projectType,
    summary: await projectCardText(project),
  })));
}

export function projectContextMetadata(project: ProjectItem): ProjectContextDatum[] {
  if (!project.projectType) return [];
  const rows: ProjectContextDatum[] = [
    { label: "Project type", value: project.projectType === "external" ? "External project" : "Internal project" },
  ];
  const add = (label: string, value: string | null | undefined) => {
    const cleaned = cleanValue(value);
    if (cleaned) rows.push({ label, value: cleaned });
  };

  add("Status", statusLabel(project.status));
  add("Role", project.role);
  const start = cleanValue(project.timeline?.start);
  const end = cleanValue(project.timeline?.end);
  add("Timeline", start && end ? `${start} – ${end}` : start ?? end);

  if (project.projectType === "external") {
    add("Client", project.external?.client);
    add("Engagement", project.external?.engagementType);
  } else {
    add("Context", contextLabel(project));
    add("Organization", project.internal?.organization);
    const team = cleanList(project.internal?.team);
    if (team.length) rows.push({ label: "Team", value: team.join(" · ") });
  }
  return rows;
}

export function projectDetailLead(project: Pick<ProjectItem, "summary">, storyText: string): string | null {
  const explicitSummary = normalizeSummaryText(project.summary ?? "");
  if (!explicitSummary || storyText.trim().toLocaleLowerCase().startsWith(explicitSummary.toLocaleLowerCase())) return null;
  return truncateAtWordBoundary(explicitSummary, 180);
}

export async function projectCardText(project: ProjectItem): Promise<string> {
  const explicitSummary = normalizeSummaryText(project.summary ?? "");
  if (explicitSummary) return truncateAtWordBoundary(explicitSummary);
  return (await projectDescriptionContent(project)).summary;
}

export async function projectMetadataDescription(project: ProjectItem, fallback = ""): Promise<string> {
  const content = await projectDescriptionContent(project);
  return truncateAtWordBoundary(content.summary || normalizeWhitespace(fallback), 158);
}

export async function projectCreativeWorkData(project: ProjectItem) {
  const content = await projectDescriptionContent(project);
  return {
    "@type": "CreativeWork",
    name: project.title,
    description: content.plainText,
    genre: project.category,
    keywords: project.tags.join(", "),
    ...(project.projectType ? { additionalType: project.projectType } : {}),
    ...(project.projectType === "external" && cleanValue(project.external?.client)
      ? { provider: { "@type": "Organization", name: cleanValue(project.external?.client) } }
      : {}),
    ...(cleanValue(project.role) ? { contributor: { "@type": "Person", roleName: cleanValue(project.role) } } : {}),
    ...(project.projectType === "internal" && cleanList(project.internal?.achievements).length
      ? { award: cleanList(project.internal?.achievements) }
      : {}),
  };
}

export async function projectDescriptionContent(
  project: ProjectDescriptionInput,
): Promise<{ html: string; plainText: string; summary: string }> {
  const explicitSummary = normalizeSummaryText(project.summary ?? "");
  const plain = project.descriptionFormat !== "html";
  const rendered = plain ? legacyPlainTextHtml(project.description) : await sanitizeHtml(project.description, project.title ?? "Project");

  return {
    html: rendered.html,
    plainText: rendered.plainText,
    summary: explicitSummary || truncateAtWordBoundary(rendered.plainText),
  };
}
