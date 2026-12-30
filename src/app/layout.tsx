import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { JourneyProvider } from '@/components/layout/JourneyProvider';

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-display',
  display: 'swap',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  icons: {
    icon: [48, 32, 16].map(size => ({
      url: `/favicon-${size}.png`, type: 'image/png', sizes: `${size}x${size}`,
    })),
    apple: { url: '/favicon-180.png', sizes: '180x180' },
  },
  title: 'Evofera · Interactive Prehistoric Earth Atlas',
  description:
    'Explore ancient Earth across the Triassic, Jurassic and Cretaceous through interactive maps, dinosaur stories and fossil evidence.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#08181a',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${cormorant.variable} ${jakarta.variable}`}>
      <body className="min-h-dvh bg-[#08181a] text-[#F5F1E9] antialiased">
        <JourneyProvider>{children}</JourneyProvider>
      </body>
    </html>
  );
}
