import type { Metadata } from 'next';
import { Cormorant_Garamond, Inter, Lora } from 'next/font/google';
import './globals.css';
import { Navbar } from '@/components/layout/Navbar';
import { AuthProvider } from '@/components/providers/AuthProvider';
import { LiteModeProvider } from '@/components/providers/LiteModeProvider';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
});

const lora = Lora({
  subsets: ['latin'],
  variable: '--font-serif',
});

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
});

export const metadata: Metadata = {
  title: 'Otaku Story — Comics & Light Novel Library',
  description:
    'Read illustrated light novels and comics with modular 3D inspection and fast low-end device performance.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${lora.variable} ${cormorant.variable}`}
      suppressHydrationWarning
    >
      <head>
        <meta name="color-scheme" content="light" />
      </head>
      <body className="antialiased min-h-screen flex flex-col">
        <AuthProvider>
          <LiteModeProvider>
            <Navbar />
            <main className="flex-1">{children}</main>
          </LiteModeProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
