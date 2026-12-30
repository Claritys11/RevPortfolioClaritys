import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, MapPin } from "lucide-react";
import { SplitHeading } from "@/components/motion/split-heading";
import { ArticleBody } from "@/components/site/article-body";
import { SectionLabel } from "@/components/site/section-label";
import type { BlogPost } from "@/lib/blog";
import { listBlogPosts } from "@/lib/content";
import { formatDate, readingMinutes } from "@/lib/format";
import { renderWriteupHtml } from "@/lib/html";
import { pageOpenGraph } from "@/lib/seo";
import { withBasePath } from "@/lib/site-config";

export const dynamicParams = false;
type Props = { params: Promise<{ slug?: string[] }> };

// Always export the index, including before the first post is published.
export function generateStaticParams() {
  return [{ slug: [] }, ...listBlogPosts().map(({ slug }) => ({ slug: [slug] }))];
}

function findPost(slug?: string[]) {
  if (!slug?.length) return null;
  return listBlogPosts().find((item) => item.slug === slug.join("/")) ?? notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = findPost((await params).slug);
  const title = post?.title ?? "Blog";
  const description = post?.summary || post?.title || "Personal notes, volunteering and life outside CTFs.";
  const path = post ? "/blog/" + post.slug : "/blog";
  return {
    title, description, alternates: { canonical: path },
    openGraph: pageOpenGraph(path, { title, description, ...(post?.cover && { images: [{ url: post.cover }] }) }),
  };
}

function PostMeta({ post }: { post: BlogPost }) {
  return (
    <div className="meta flex flex-wrap items-center gap-x-5 gap-y-2">
      {post.topic && <span className="font-semibold text-foreground">{post.topic}</span>}
      <time dateTime={post.date}>{formatDate(post.date)}</time>
      {post.location && (
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <MapPin className="size-3.5 shrink-0" aria-hidden />
          <span className="[overflow-wrap:anywhere]">{post.location}</span>
        </span>
      )}
      <span>{readingMinutes(post.content)} min read</span>
    </div>
  );
}

export default async function BlogPage({ params }: Props) {
  const post = findPost((await params).slug);
  if (post) {
    const { html } = await renderWriteupHtml(post.content, { altPrefix: post.title });
    return (
      <main className="mx-auto max-w-3xl px-5 pt-28 pb-24 [overflow-wrap:anywhere] md:pt-40">
        <Link className="mb-16 inline-flex items-center gap-2 hover:text-primary" href="/blog"><ArrowLeft size={18} />Blog</Link>
        <PostMeta post={post} />
        <h1 className="mt-5 mb-10 font-display text-5xl leading-none font-bold tracking-tight md:text-7xl">{post.title}</h1>
        {post.cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="mb-10 w-full rounded-md" src={withBasePath(post.cover)!} alt="" />
        )}
        <ArticleBody html={html} />
      </main>
    );
  }

  const posts = listBlogPosts();
  return (
    <main className="mx-auto max-w-[1600px] px-4 pt-32 pb-24 md:px-8 md:pt-44">
      <SectionLabel index={5} name="blog" />
      <SplitHeading as="h1" text="Blog" deferUntilIdle className="mt-4 mb-16 font-display text-[18vw] leading-[0.8] font-black tracking-[-0.05em] md:text-[12vw]" />
      {!posts.length && (
        <div className="border-t pt-8 text-xl">
          <p>My first post is still in the works.</p>
          <Link className="mt-3 inline-block underline underline-offset-4 hover:text-primary" href="/writeups">Browse CTF writeups</Link>
        </div>
      )}
      {posts.map((item, index) => (
        <Link key={item.slug} href={"/blog/" + item.slug}
          className="group grid items-center gap-6 border-t py-8 last:border-b focus-visible:outline-primary md:grid-cols-12 md:gap-10 md:py-12">
          {item.cover && (
            <div className={index === 0 ? "overflow-hidden rounded-md md:col-span-6" : "overflow-hidden rounded-md md:col-span-4"}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={withBasePath(item.cover)!} alt="" loading={index ? "lazy" : "eager"}
                className="aspect-[16/10] w-full object-cover motion-safe:transition-transform motion-safe:duration-500 group-hover:scale-105" />
            </div>
          )}
          <div className={item.cover ? (index ? "md:col-span-7" : "md:col-span-5") : "md:col-span-11"}>
            <PostMeta post={item} />
            <h2 className="mt-4 max-w-[27ch] font-display text-4xl leading-none font-bold tracking-tight [overflow-wrap:anywhere] group-hover:text-primary md:text-5xl xl:text-6xl">{item.title}</h2>
            {item.summary && <p className="mt-4 max-w-prose text-lg text-muted-foreground [overflow-wrap:anywhere]">{item.summary}</p>}
          </div>
          <ArrowUpRight aria-hidden className="hidden size-9 justify-self-end self-start group-hover:text-primary md:block" />
        </Link>
      ))}
    </main>
  );
}
