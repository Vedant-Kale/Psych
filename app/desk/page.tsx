import type { Metadata } from 'next';
import Link from 'next/link';
import { StatusBadge } from '@/components/StatusBadge';
import { allPosts, allProjects } from '@/lib/content';
import { domainLabel, postTypeLabel } from '@/lib/content/labels';

export const metadata: Metadata = {
  title: 'Desk',
  description: 'The projects on the desk, the Palace trails behind them, and the Order.',
};

export default function DeskPage() {
  const projects = allProjects();
  // Stories are about people work, not the desk; everything else is engineering thinking.
  const palace = allPosts().filter((p) => p.type !== 'story');

  return (
    <main className="page" data-zone="desk">
      <h1>Desk</h1>
      <p className="lead">One in the morning, the laptop still open. The projects, the thinking behind them, and the Order.</p>

      <h2>Projects</h2>
      <ul className="list">
        {projects.map((p) => (
          <li key={p.slug}>
            <Link href={`/projects/${p.slug}/`}>{p.title}</Link> <StatusBadge status={p.status} />
            <p>{p.summary}</p>
            <p className="meta">{p.domains.map((d) => domainLabel[d]).join(' · ')}</p>
            {p.trail && (
              <p>
                <Link href={`/palace/${p.trail}/`}>The thinking behind it</Link>
              </p>
            )}
          </li>
        ))}
      </ul>

      {palace.length > 0 && (
        <>
          <h2>The Palace</h2>
          <ul className="list">
            {palace.map((p) => (
              <li key={p.slug}>
                <Link href={`/palace/${p.slug}/`}>{p.title}</Link> <span className="meta">· {postTypeLabel[p.type]}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2>The Order</h2>
      <p>
        <Link href="/order/">Order an engineer</Link>: describe what you need and get the work that matches, with evidence.
      </p>
    </main>
  );
}
