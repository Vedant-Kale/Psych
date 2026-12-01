import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'PSYCH — Vedant Kale', template: '%s — PSYCH — Vedant Kale' },
  description: 'An immersive portfolio by Vedant Kale, AI engineer.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-AU">
      <body>
        {children}
        <footer className="site-foot">
          <nav aria-label="Site">
            <Link href="/">The night</Link>
            <Link href="/facts/">Facts</Link>
            <Link href="/order/">The Order</Link>
            <Link href="/privacy/">Privacy</Link>
            <Link href="/influences/">Influences</Link>
          </nav>
        </footer>
      </body>
    </html>
  );
}
