import type { Metadata } from 'next';
import Link from 'next/link';
import { allPosts, profile } from '@/lib/content';
import { postTypeLabel } from '@/lib/content/labels';

export const metadata: Metadata = {
  title: 'Venue',
  description: 'Bar, stadium, zoo and events work in Melbourne venues, and the posts that came out of it.',
};

// The posts that are about venue floors: the bar note and the stories told from a bar or function.
const venuePosts = ['zoo-function-welcome', 'busy-saturday-two-floors', 'why-bars-light-amber'];

export default function VenuePage() {
  const { roles } = profile();
  const bySlug = new Map(allPosts().map((p) => [p.slug, p]));
  const posts = venuePosts.flatMap((slug) => bySlug.get(slug) ?? []);

  return (
    <main className="page" data-zone="venue">
      <h1>Venue</h1>
      <p className="lead">Warm light, a full room, and a team that has to move together. Work behind bars and on the floor in Melbourne venues.</p>

      <h2>Roles</h2>
      <ul className="list" aria-label="Roles">
        {roles.map((r) => (
          <li key={r.title}>{r.title}</li>
        ))}
      </ul>

      {posts.length > 0 && (
        <>
          <h2>From the floor</h2>
          <ul className="list">
            {posts.map((p) => (
              <li key={p.slug}>
                <Link href={`/palace/${p.slug}/`}>{p.title}</Link> <span className="meta">· {postTypeLabel[p.type]}</span>
                <p>{p.summary}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
