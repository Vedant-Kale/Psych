import type { Metadata } from 'next';
import Link from 'next/link';
import { allPosts } from '@/lib/content';
import { postTypeLabel } from '@/lib/content/labels';

export const metadata: Metadata = {
  title: 'Pitch',
  description: 'Captaincy and football: leading a college team to a tournament win.',
};

const captaincySlug = 'captaincy-college-final';

// shortcut: achievements are hard-coded from the captaincy post, the only source today; move to profile.yaml when a second one exists.
const achievements = ['Captain of the football team at Pillai College of Engineering', 'Won the inter-college football tournament as captain, final 4-3'];

export default function PitchPage() {
  const post = allPosts().find((p) => p.slug === captaincySlug);

  return (
    <main className="page" data-zone="pitch">
      <h1>Pitch</h1>
      <p className="lead">Golden dusk, floodlights coming on, and a team that needs a call. Captaincy is where I learned to make it.</p>

      <h2>Achievements</h2>
      <ul className="list" aria-label="Achievements">
        {achievements.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>

      {post && (
        <>
          <h2>Captaincy</h2>
          <ul className="list">
            <li>
              <Link href={`/palace/${post.slug}/`}>{post.title}</Link> <span className="meta">· {postTypeLabel[post.type]}</span>
              <p>{post.summary}</p>
            </li>
          </ul>
        </>
      )}
    </main>
  );
}
