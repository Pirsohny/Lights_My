import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin', 'cyrillic'] });

export const metadata: Metadata = {
  title: 'Графіки відключень світла — Київ',
  description: 'Моніторинг графіків відключень електроенергії для вашої підгрупи в Києві',
  keywords: ['відключення світла', 'Київ', 'графік', 'ДТЕК', 'електроенергія'],
  authors: [{ name: 'Kyiv Outage Monitor' }],
  viewport: 'width=device-width, initial-scale=1',
  themeColor: '#0f172a',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="uk">
      <head>
        <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>💡</text></svg>" />
      </head>
      <body className={inter.className}>{children}</body>
    </html>
  );
}
