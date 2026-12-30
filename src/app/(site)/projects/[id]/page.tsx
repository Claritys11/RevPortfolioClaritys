import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Media } from "@/components/site/media";
import { SectionLabel } from "@/components/site/section-label";
import { SplitHeading } from "@/components/motion/split-heading";
import { listProjects } from "@/lib/data/projects";
import { getProfile, listWriteups } from "@/lib/content";
import {
  breadcrumbJsonLd,
  dynamicKeywords,
  jsonLdScript,
  pageOpenGraph,
} from "@/lib/seo";
import { ids } from "@/lib/seo-graph";
import { siteUrl } from "@/lib/site";
import {
  formatProjectFee,
  projectContextMetadata,
  projectDetailLead,
  projectCreativeWorkData,
  projectDescriptionContent,
  projectMetadataDescription,
  projectWorkLists,
} from "@/lib/project-content";
import type { ProjectItem } from "@/lib/types";

export const dynamicParams = false;

type Params = { params: Promise<{ id: string }> };

type ProjectSectionProps = { title: string; items?: string[] };

function ProjectListSection({ title, items = [] }: ProjectSectionProps) {
  const populated = items.map((item) => item.trim()).filter(Boolean);
  if (!populated.length) return null;
  return (
    <section className="project-detail-section">
      <h2>{title}</h2>
      <ul>
        {populated.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </section>
  );
}

function ProjectTextSection({ title, text }: { title: string; text?: string | null }) {
  const value = text?.trim();
  if (!value) return null;
  return (
    <section className="project-detail-section">
      <h2>{title}</h2>
      <p>{value}</p>
    </section>
  );
}

function statusText(status: ProjectItem["status"]): string | null {
  if (!status) return null;
  return status[0].toUpperCase() + status.slice(1);
}

async function getProject(id: string) {
  return (await listProjects()).find((project) => project.id === id) ?? null;
}

export async function generateStaticParams() {
  return (await listProjects()).map((project) => ({ id: project.id }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const [project, profile, writeups, projects] = await Promise.all([getProject((await params).id), getProfile(), listWriteups(), listProjects()]);
  if (!project) return { title: "Not found", robots: { index: false } };
  const pathname = `/projects/${encodeURIComponent(project.id)}`;
  const fallback = `${project.title} — ${project.category} project by ${profile.displayName}.`;
  const description = await projectMetadataDescription(project, fallback);
  const image = project.imageUrl
    ? (project.imageUrl.startsWith("http") ? project.imageUrl : project.imageUrl.startsWith("/") ? project.imageUrl : `/${project.imageUrl}`)
    : undefined;
  return {
    title: `${project.title} — ${project.category}`,
    description,
    keywords: dynamicKeywords(profile, writeups, projects, [project.category, ...project.tags]),
    alternates: { canonical: pathname },
    openGraph: pageOpenGraph(pathname, { title: project.title, description, ...(image ? { images: [{ url: image, alt: project.title }] } : {}) }, profile),
  };
}

export default async function ProjectDetailPage({ params }: Params) {
  const [project, projects] = await Promise.all([getProject((await params).id), listProjects()]);
  if (!project) notFound();

  const content = await projectDescriptionContent(project);
  const base = siteUrl();
  const pathname = `/projects/${encodeURIComponent(project.id)}`;
  const detailUrl = `${base}${pathname}`;
  const image = project.imageUrl
    ? (project.imageUrl.startsWith("http") || project.imageUrl.startsWith("data:") ? project.imageUrl : `${base}${project.imageUrl.startsWith("/") ? project.imageUrl : `/${project.imageUrl}`}`)
    : undefined;
  const creativeWork = await projectCreativeWorkData(project);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        ...creativeWork,
        "@id": `${detailUrl}#project`,
        url: detailUrl,
        image: image?.startsWith("data:") ? undefined : image,
        creator: { "@id": ids(base).person },
        isPartOf: { "@id": ids(base).website },
        sameAs: project.projectUrl ?? undefined,
      },
      breadcrumbJsonLd(base, [
        { name: "Home", path: "/" },
        { name: "Projects", path: "/projects" },
        { name: project.title, path: pathname },
      ]),
    ],
  };

  const contextualMetadata = projectContextMetadata(project);
  const contextualLists = projectWorkLists(project);
  const publicFee = project.projectType === "external" && project.external?.fee?.publiclyVisible
    ? project.external.fee
    : null;
  const links = [
    ...(project.projectUrl ? [{ label: "Project link", url: project.projectUrl }] : []),
    ...(project.links ?? []),
  ].filter((link, index, all) => all.findIndex((candidate) => candidate.url === link.url) === index);
  const currentIndex = projects.findIndex((item) => item.id === project.id);
  const previous = currentIndex > 0 ? projects[currentIndex - 1] : null;
  const next = currentIndex >= 0 && currentIndex < projects.length - 1 ? projects[currentIndex + 1] : null;
  const lead = projectDetailLead(project, content.plainText);
  const technologies = project.technologies?.length ? project.technologies : project.tags;

  return (
    <main className="project-detail mx-auto max-w-[1440px] px-4 pt-32 pb-24 md:px-8 md:pt-44">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />
      <Link href="/projects" className="meta inline-flex min-h-11 items-center hover:text-foreground">← all projects</Link>

      <header className="project-detail-header mt-8 md:mt-12">
        <div className="project-detail-kicker">
          <SectionLabel index={3} name={project.category.toLowerCase()} />
          <div className="project-detail-type" aria-label={project.projectType ? `${project.projectType} project` : "Project"}>
            {project.projectType && <span>{project.projectType === "external" ? "External project" : "Internal project"}</span>}
            {statusText(project.status) && <span>{statusText(project.status)}</span>}
          </div>
        </div>
        <SplitHeading as="h1" text={project.title} deferUntilIdle keepWordsTogether className="mt-5 mb-8 max-w-6xl font-display text-[11.8vw] leading-[0.86] font-black tracking-[-0.05em] md:text-[8vw]" />
        {lead && <p className="project-detail-lead">{lead}</p>}
      </header>

      {project.imageUrl && <Media src={project.imageUrl} alt={`${project.title} project cover`} eager className="project-detail-cover aspect-[16/9] w-full" />}

      <div className="project-detail-layout">
        <div className="project-detail-story">
          {content.html && <article className="project-prose" dangerouslySetInnerHTML={{ __html: content.html }} />}
          {project.projectType === "internal" && <ProjectTextSection title="Objective" text={project.internal?.objective} />}
          {project.projectType === "internal" && <ProjectTextSection title="Motivation" text={project.internal?.motivation} />}
          <ProjectListSection title="Scope of work" items={contextualLists.scope} />
          <ProjectListSection title="My contributions" items={contextualLists.contributions} />
          <ProjectListSection title="Deliverables" items={project.deliverables} />
          <ProjectTextSection title="Outcome" text={project.outcome} />
          {project.projectType === "internal" && <ProjectListSection title="Achievements" items={project.internal?.achievements} />}
          <ProjectListSection title="Credits" items={project.credits?.map((credit) => credit.role ? `${credit.name} — ${credit.role}` : credit.name)} />
          {!!project.gallery?.length && (
            <section className="project-detail-section" aria-labelledby="project-gallery-heading">
              <h2 id="project-gallery-heading">Gallery</h2>
              <div className="project-gallery">
                {project.gallery.map((item, index) => (
                  <Media key={`${item.src}-${index}`} src={item.src} alt={item.alt} className="aspect-[4/3] w-full" />
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="project-detail-rail" aria-label="Project details">
          {contextualMetadata.length > 0 && (
            <dl className="project-metadata">
              {contextualMetadata.map((item) => (
                <div key={item.label}>
                  <dt>{item.label}</dt>
                  <dd>{item.value}</dd>
                </div>
              ))}
              {publicFee && (
                <div>
                  <dt>Project fee</dt>
                  <dd>{formatProjectFee(publicFee)}</dd>
                </div>
              )}
            </dl>
          )}
          {(technologies.length > 0 || project.tags.length > 0) && (
            <section className="project-rail-section">
              <h2>Technologies</h2>
              <ul className="project-technology-list">
                {[...new Set(technologies)].map((technology) => <li key={technology}>{technology}</li>)}
              </ul>
            </section>
          )}
          {links.length > 0 && (
            <nav className="project-rail-section project-links" aria-label="Project links">
              <h2>Links</h2>
              {links.map((link) => (
                <a key={`${link.label}-${link.url}`} href={link.url} target="_blank" rel="noopener noreferrer">
                  {link.label} <span aria-hidden="true">↗</span>
                </a>
              ))}
            </nav>
          )}
        </aside>
      </div>

      {(previous || next) && (
        <nav className="project-pagination" aria-label="Project navigation">
          {previous ? <Link href={`/projects/${encodeURIComponent(previous.id)}`} rel="prev"><span>Previous project</span><strong>{previous.title}</strong></Link> : <span />}
          {next ? <Link href={`/projects/${encodeURIComponent(next.id)}`} rel="next"><span>Next project</span><strong>{next.title}</strong></Link> : <span />}
        </nav>
      )}
    </main>
  );
}
