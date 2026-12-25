import type { Metadata } from 'next';
import Link from 'next/link';
import { allCertificates, profile } from '@/lib/content';

export const metadata: Metadata = {
  title: 'Study',
  description: 'Education and certificates, and the people and libraries this site learns from.',
};

export default function StudyPage() {
  const { education } = profile();
  const certificates = allCertificates();

  return (
    <main className="page" data-zone="study">
      <h1>Study</h1>
      <p className="lead">A clear morning, a quiet hall, and a lot still to learn.</p>

      <h2>Education</h2>
      <ul className="list" aria-label="Education">
        {education.map((e) => (
          <li key={e.degree}>
            {e.degree}, {e.institution} <span className="meta">· {e.status}</span>
          </li>
        ))}
      </ul>

      {certificates.length > 0 && (
        <>
          <h2>Certificates</h2>
          <ul className="list" aria-label="Certificates">
            {certificates.map((c) => (
              <li key={c.slug}>
                {c.url ? <a href={c.url}>{c.title}</a> : c.title} <span className="meta">· {c.issuer}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2>Influences</h2>
      <p>
        The libraries and ideas behind this site are credited on the <Link href="/influences/">influences page</Link>.
      </p>
    </main>
  );
}
