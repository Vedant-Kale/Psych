import Link from 'next/link';
import { skipLinks } from '@/lib/zones';

export function SkipWorld() {
  return (
    <nav className="skip-world" aria-label="Skip the world">
      <strong>Skip the world</strong>
      <ul>
        {skipLinks().map((l) => (
          <li key={l.path}>
            <Link href={l.path}>{l.label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
