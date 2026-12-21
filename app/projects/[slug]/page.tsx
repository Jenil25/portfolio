import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ListRow, RowList } from "@/components/list-row";
import { Markdown } from "@/components/markdown";
import { MEASURE, Page, PageHeader, Section, Split } from "@/components/page";
import { getProjectBySlug, getRelatedProjects, projects } from "@/content/projects";
import type { BeforeAfter } from "@/lib/types";
import { cn } from "@/lib/utils";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const project = getProjectBySlug(slug);
  if (!project) return { title: "Not found" };
  return {
    title: project.name,
    description: project.summary,
  };
}

export default async function ProjectDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const project = getProjectBySlug(slug);
  if (!project) notFound();

  const related = getRelatedProjects(project.slug, 3);

  // One scrolling page instead of tabs: a skimmer never clicks a tab, so the architecture
  // went unread. A section exists only once its field is written.
  const sections = [
    { id: "overview", title: "Overview", body: <p>{project.description}</p> },
    ...(project.beforeAfter
      ? [
          {
            id: "before-after",
            title: "Before and after",
            body: <BeforeAfterChart rows={project.beforeAfter} />,
          },
        ]
      : []),
    ...(project.architecture
      ? [
          {
            id: "architecture",
            title: "Architecture",
            body: <Markdown>{project.architecture}</Markdown>,
          },
        ]
      : []),
    ...(project.story
      ? [{ id: "story", title: "Story", body: <Markdown>{project.story}</Markdown> }]
      : []),
  ];

  const links = [
    project.github && { label: "Source", href: project.github },
    project.demo && { label: "Live", href: project.demo },
  ].filter((l): l is { label: string; href: string } => Boolean(l));

  return (
    <Page>
      <PageHeader
        title={project.name}
        before={
          <Link
            href="/projects"
            className="text-small text-subtle hover:text-foreground transition-colors"
          >
            ← Projects
          </Link>
        }
      >
        <p>{project.summary}</p>
      </PageHeader>

      <Split
        side={
          <div className="space-y-8">
            <dl className="text-small space-y-4">
              <div>
                <dt className="text-subtle">When</dt>
                <dd className="mt-0.5 font-mono">{project.date}</dd>
              </div>
              <div>
                <dt className="text-subtle">Stack</dt>
                <dd className="text-muted mt-0.5">{project.techStack.join(", ")}</dd>
              </div>
              {links.length > 0 && (
                <div>
                  <dt className="text-subtle">Links</dt>
                  <dd className="mt-0.5 flex flex-wrap gap-x-4">
                    {links.map((l) => (
                      <a
                        key={l.label}
                        href={l.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="link"
                      >
                        {l.label} ↗
                      </a>
                    ))}
                  </dd>
                </div>
              )}
            </dl>
            {sections.length > 1 && (
              <nav aria-label="On this page" className="hidden lg:block">
                <p className="text-small text-subtle">On this page</p>
                <ul className="text-small mt-2 space-y-1.5">
                  {sections.map((s) => (
                    <li key={s.id}>
                      <a
                        href={`#${s.id}`}
                        className="text-muted hover:text-foreground transition-colors"
                      >
                        {s.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </div>
        }
      >
        <div className={MEASURE}>
          {project.metrics && project.metrics.length > 0 && (
            <dl className="mb-12 grid grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-3">
              {project.metrics.map((m) => (
                // dt must come first in the markup; flex-col-reverse puts the number on top,
                // and justify-end keeps it top-aligned when a neighbouring label wraps.
                <div key={m.label} className="flex flex-col-reverse justify-end gap-1">
                  <dt className="text-small text-subtle">{m.label}</dt>
                  <dd className="text-lead font-mono">{m.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {sections.map((s, i) => (
            <section key={s.id} aria-labelledby={s.id} className={cn(i > 0 && "mt-14")}>
              <h2 id={s.id} className="text-lead mb-4 font-semibold">
                {s.title}
              </h2>
              {s.body}
            </section>
          ))}
        </div>
      </Split>

      {related.length > 0 && (
        <Section title="Related" i={3}>
          <RowList>
            {related.map((p) => (
              <ListRow
                key={p.slug}
                href={`/projects/${p.slug}`}
                title={p.name}
                description={p.summary}
              />
            ))}
          </RowList>
        </Section>
      )}
    </Page>
  );
}

/** Measured before/after pairs as bars on one shared scale, so the drops compare honestly. */
function BeforeAfterChart({ rows }: { rows: BeforeAfter[] }) {
  const max = Math.max(...rows.map((r) => r.before));
  const bar = (value: number) => ({ width: `${Math.max((value / max) * 100, 1)}%` });
  return (
    <figure>
      <figcaption className="text-small text-muted mb-6">
        Seconds of silence a caller heard, measured on production calls before and after the change.{" "}
        <span className="text-subtle">Grey: before. Solid: after.</span>
      </figcaption>
      <ul className="space-y-5">
        {rows.map((r) => (
          <li key={r.label}>
            <p className="text-small">{r.label}</p>
            <div className="mt-1.5 grid grid-cols-[1fr_6.5rem] items-center gap-x-3 gap-y-1">
              <div className="bg-line h-2 rounded-full" style={bar(r.before)} />
              <span className="text-meta text-subtle font-mono">
                {r.beforeText ?? `${r.before} s`}
              </span>
              <div className="bg-foreground h-2 rounded-full" style={bar(r.after)} />
              <span className="text-meta font-mono">{r.afterText ?? `${r.after} s`}</span>
            </div>
          </li>
        ))}
      </ul>
    </figure>
  );
}
