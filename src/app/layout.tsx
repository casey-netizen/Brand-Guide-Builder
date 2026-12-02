import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { ToastProvider } from '@/components/ui/primitives';
import { AuthGate } from '@/components/auth/AuthGate';
import '@/styles/studio.css';
import '@/styles/studio-theme.css';
import '@/styles/guide.css';
import '@/styles/editor.css';
import '@/styles/bite.css';

export const metadata: Metadata = {
  title: 'Brand Guide Builder · Brand Storey Studio',
  description: 'Interactive brand guidelines by Brand Storey Studio.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* Studio interface fonts (free, from Google Fonts). Client guides load their own brand fonts. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Raleway:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400&family=Geist+Mono:wght@400;500&display=swap"
        />
      </head>
      <body>
        <ToastProvider>
          <AuthGate>{children}</AuthGate>
        </ToastProvider>
      </body>
    </html>
  );
}
