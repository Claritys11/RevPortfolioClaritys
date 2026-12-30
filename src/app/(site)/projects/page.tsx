import type { Metadata } from "next";
import Link from "next/link";
import { Reveal } from "@/components/motion/reveal";
import { SplitHeading } from "@/components/motion/split-heading";
import { Media } from "@/components/site/media";
import { SectionLabel } from "@/components/site/section-label";
import { listProjects } from "@/lib/data/projects";
import { breadcrumbJsonLd, dynamicKeywords, jsonLdScript, pageOpenGraph, truncate } from "@/lib/seo";
import { getProfile, listWriteups } from "@/lib/content";
import { ids } from "@/lib/seo-graph";
import { siteUrl } from "@/lib/site";
import { projectCardText } from "@/lib/project-content";
import { ProjectTypeBadge } from "@/components/site/project-type-badge";

export async function generateMetadata(): Promise<Metadata> {
  const [projects, profile, writeups] = await Promise.all([listProjects(), getProfile(), listWriteups()]);
  return {
    title: `${projects.length} Projects — Security Tooling & Web Apps`,
    description: truncate(`${projects.length} projects by ${profile.displayName} (${profile.alias}): ${projects.map((p) => p.title.split(" — ")[0]).join(", ")}.`, 158),
    keywords: dynamicKeywords(profile, writeups, projects),
    alternates: { canonical: "/projects" },
    openGraph: pageOpenGraph("/projects", { description: truncate(`Security tooling and web apps by ${profile.displayName}.`, 158) }, profile),
  };
}

export default async function ProjectsPage() {
  const projects = await listProjects();
  const cards = await Promise.all(projects.map(async (project) => ({ project, summary: await projectCardText(project) })));
  const base = siteUrl();
  const abs = (u: string | null) => (u ? (u.startsWith("http") || u.startsWith("data:") ? u : `${base}${u}`) : undefined);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        url: `${base}/projects`,
        name: "Projects",
        isPartOf: { "@id": ids(base).website },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: projects.length,
          itemListElement: projects.map((p, i) => ({
            "@type": "ListItem",
            position: i + 1,
            item: {
              "@type": "CreativeWork",
              name: p.title,
              description: cards[i].summary,
              url: `${base}/projects/${encodeURIComponent(p.id)}`,
              sameAs: p.projectUrl ?? undefined,
              image: abs(p.imageUrl)?.startsWith("data:") ? undefined : abs(p.imageUrl),
              genre: p.category,
              keywords: p.tags.join(", "),
              creator: { "@id": ids(base).person },
            },
          })),
        },
      },
      breadcrumbJsonLd(base, [
        { name: "Home", path: "/" },
        { name: "Projects", path: "/projects" },
      ]),
    ],
  };
  return (
    <main className="mx-auto max-w-[1600px] px-4 pt-32 pb-24 md:px-8 md:pt-44">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />
      <SectionLabel index={3} name="projects" />
      <SplitHeading as="h1" text="Projects" deferUntilIdle className="mt-4 mb-20 font-display text-[18vw] leading-[0.8] font-black tracking-[-0.05em] md:text-[12vw]" />
      <Reveal stagger className="grid gap-x-8 gap-y-20 md:grid-cols-2">
        {cards.map(({ project: p, summary }, i) => (
          <article key={p.id} className={i % 2 ? "md:mt-32" : ""}>
            <Media src={p.imageUrl} alt={p.title} eager={i === 0} className="aspect-[4/3] w-full" />
            <div className="mt-5 flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
              <h2 className="font-display text-3xl font-semibold tracking-tight [overflow-wrap:anywhere]"><Link href={`/projects/${encodeURIComponent(p.id)}`} className="hover:text-primary">{p.title}</Link></h2>
              <span className="flex max-w-full flex-wrap items-center gap-2 [overflow-wrap:anywhere]">
                <ProjectTypeBadge type={p.projectType} />
                <span className="meta">{p.category}</span>
              </span>
            </div>
            {summary && <p className="mt-3 text-muted-foreground">{summary}</p>}
            {p.tags.length > 0 && <p className="meta mt-4">{p.tags.join(" · ")}</p>}
            <div data-project-actions className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link href={`/projects/${encodeURIComponent(p.id)}`} className="meta inline-flex whitespace-nowrap border-b border-primary pb-1 text-foreground">
                project details ↗
              </Link>
              {p.projectUrl && (
                <a href={p.projectUrl} target="_blank" rel="noopener noreferrer" className="meta inline-flex whitespace-nowrap border-b border-primary pb-1 text-foreground">
                  visit ↗
                </a>
              )}
            </div>
          </article>
        ))}
      </Reveal>
    </main>
  );
}
