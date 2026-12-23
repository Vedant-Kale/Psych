import type { Metadata } from 'next';
import Link from 'next/link';
import { Order } from '@/components/order/Order';
import type { Sources } from '@/components/order/SourceLinks';
import { allPosts, allProjects, profile } from '@/lib/content';

export const metadata: Metadata = {
  title: 'The Order',
  description: 'Describe the engineer you need and get the matching work from Vedant Kale, with a source for every claim.',
};

export default function OrderPage() {
  const sources: Sources = { profile: { title: 'Facts', href: '/facts/' } };
  for (const p of allProjects()) sources[p.slug] = { title: p.title, href: `/projects/${p.slug}/` };
  for (const p of allPosts()) sources[p.slug] = { title: p.title, href: `/palace/${p.slug}/` };

  return (
    <main className="page order" data-zone="desk">
      <h1>The Order</h1>
      <p className="lead">
        Tell me the engineer you need. I&apos;ll mix it from work I&apos;ve actually done, and show where each part comes from.
      </p>
      <p className="meta">
        Your orders are kept for 30 days, never with your IP address. <Link href="/privacy/">What is kept and why</Link>
      </p>
      <Order sources={sources} profile={profile()} />
    </main>
  );
}
