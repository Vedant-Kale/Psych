import type { Metadata } from 'next';
import { Atkinson_Hyperlegible_Next, Bricolage_Grotesque } from 'next/font/google';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { SkipWorld } from '@/components/SkipWorld';
import './skins.css';
import './globals.css';

const display = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-display', display: 'swap' });
const body = Atkinson_Hyperlegible_Next({ subsets: ['latin'], variable: '--font-body', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'PSYCH — Vedant Kale', template: '%s — PSYCH — Vedant Kale' },
  description: 'An immersive portfolio by Vedant Kale, AI engineer.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-AU" className={`${display.variable} ${body.variable}`}>
      <body>
        <SkipWorld />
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
