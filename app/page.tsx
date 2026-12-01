import Link from 'next/link';
import type { ReactNode } from 'react';
import { Clock } from '@/components/night/Clock';
import { Stage } from '@/components/night/Stage';
import { StatusBadge } from '@/components/StatusBadge';
import { allProjects, allRoadmap, postBySlug } from '@/lib/content';
import { projectStatuses } from '@/lib/content/schema';
import { hours, type HourId } from '@/lib/night/hours';
import './night.css';

/** A story the page quotes. Missing content fails the build instead of leaving an hour empty. */
function Story({ slug }: { slug: string }) {
  const post = postBySlug(slug);
  if (!post) throw new Error(`home page needs content/posts/${slug}.md`);
  return (
    <>
      <p>{post.summary}</p>
      <p>
        <Link href={`/palace/${post.slug}/`}>Read the story: {post.title}</Link>
      </p>
    </>
  );
}

/**
 * The scene behind the 21:00 words (assets/blender/bar.py): a rendered picture, with the same bar in 3D laid over it
 * when the visitor's device can show it. Decorative: the words say what it shows.
 */
function BarArt() {
  return (
    <div className="hour-art">
      <picture>
        <source media="(orientation: portrait)" srcSet="/night/bar-phone.webp" width={780} height={1688} />
        <img src="/night/bar-wide.webp" alt="" width={1920} height={1080} loading="lazy" decoding="async" />
      </picture>
      <Stage />
    </div>
  );
}

export default function Home() {
  const projects = allProjects();
  const work = [
    ...projects.map((p) => ({ title: p.title, status: p.status, href: `/projects/${p.slug}/` })),
    ...allRoadmap().map((r) => ({ title: r.title, status: r.status, href: undefined })),
  ].sort((a, b) => projectStatuses.indexOf(a.status) - projectStatuses.indexOf(b.status));

  // What each hour says: only what content/ states. The coffee walk has no content yet, so it says nothing.
  const says: Record<HourId, ReactNode> = {
    pitch: <Story slug="captaincy-college-final" />,
    bar: (
      <>
        <Story slug="busy-saturday-two-floors" />
        <Story slug="zoo-function-welcome" />
        <p>
          <Link href="/order/">Order an engineer</Link>: describe what you need and get the matching work, with sources.
        </p>
      </>
    ),
    desk: (
      <ul className="list">
        {projects.map((p) => (
          <li key={p.slug}>
            <Link href={`/projects/${p.slug}/`}>{p.title}</Link> <StatusBadge status={p.status} />
            <p>{p.summary}</p>
          </li>
        ))}
      </ul>
    ),
    coffee: null,
    dawn: (
      <ul className="list">
        {work.map((w) => (
          <li key={w.title}>
            {w.href ? <Link href={w.href}>{w.title}</Link> : w.title} <StatusBadge status={w.status} />
          </li>
        ))}
      </ul>
    ),
  };

  return (
    <main className="night">
      <Link className="skip night-skip" href="/facts/">
        Skip to the facts
      </Link>
      <Clock />
      <header className="night-opening">
        <h1>PSYCH</h1>
        <p className="lead">One night in Melbourne, from dusk to dawn.</p>
        <p>Scroll through five hours. The 3D night is still being built, so each hour is a still frame for now.</p>
      </header>
      {hours.map((h) => (
        <section key={h.id} id={h.id} className={`hour hour-${h.id}`} aria-labelledby={`${h.id}-title`}>
          {h.id === 'bar' && <BarArt />}
          <div className="hour-words">
            <h2 id={`${h.id}-title`}>
              <span className="hour-time">{h.time}</span> <span className="hour-name">{h.title}</span>
            </h2>
            <p className="hour-scene">{h.scene}</p>
            {says[h.id]}
          </div>
        </section>
      ))}
    </main>
  );
}
