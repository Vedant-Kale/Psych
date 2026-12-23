import Link from 'next/link';
import { fastPath, zones } from '@/lib/zones';

export default function Home() {
  return (
    <main className="page">
      <h1>Vedant Kale</h1>
      <p className="lead">AI engineer in Melbourne. Pick a zone to see the work, or skip straight to the facts.</p>
      <ul className="list">
        {[...zones, fastPath].map((l) => (
          <li key={l.path}>
            <Link href={l.path}>{l.label}</Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
