import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { WorkspaceProvider } from '@/lib/store/workspace-store';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'SmartPrint Pro — Print Smart. Work Better.',
  description:
    'Modern Windows desktop-style document printing management application with USB printer diagnostics, PKR pricing, and online payments.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-canvas text-text selection:bg-primary/20 selection:text-text">
        <WorkspaceProvider>{children}</WorkspaceProvider>
      </body>
    </html>
  );
}
