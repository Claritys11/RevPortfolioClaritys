import type { ProjectType } from "@/lib/types";

export function ProjectTypeBadge({ type }: { type?: ProjectType }) {
  if (!type) return null;

  const label = type === "external" ? "External project" : "Internal project";
  return (
    <span
      className="project-type-badge inline-flex w-fit shrink-0 items-center rounded-full border border-border px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase"
      data-project-type={type}
    >
      {label}
    </span>
  );
}
