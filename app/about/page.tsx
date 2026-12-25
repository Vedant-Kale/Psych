import type { Metadata } from 'next';
import { profile } from '@/lib/content';

export const metadata: Metadata = {
  title: 'About',
  description: 'Who Vedant Kale is, and what he does outside work.',
};

export default function AboutPage() {
  const { name, headline, location, hobbies } = profile();

  return (
    <main className="page" data-zone="about">
      <h1>About</h1>
      <p className="lead">
        {name}. {headline}. Based in {location}.
      </p>

      <h2>Outside work</h2>
      <ul className="list" aria-label="Hobbies">
        {hobbies.map((h) => (
          <li key={h}>{h}</li>
        ))}
      </ul>
    </main>
  );
}
