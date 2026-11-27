import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Pinyon_Script } from "next/font/google";
import localFont from "next/font/local";
import Script from "next/script";
import "./globals.css";
import { Providers } from "@/components/providers";
import { MobileDock } from "@/components/ui/layout/mobile-dock";
import { PendingFusionRedirect } from "@/components/ui/fusion/pending-fusion";
import { StreakTakeover } from "@/components/ui/features/streak-takeover";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Self-hosted: Turbopack fails on Google's "kit" font URLs for Playfair
// ("next/font/google queries have exactly one entry"). Variable 400–900.
const playfairDisplay = localFont({
  variable: "--font-playfair",
  display: "swap",
  src: [
    { path: "./fonts/playfair-display-latin.woff2", weight: "400 900", style: "normal" },
    { path: "./fonts/playfair-display-italic-latin.woff2", weight: "400 900", style: "italic" },
  ],
});

const pinyonScript = Pinyon_Script({
  variable: "--font-pinyon",
  subsets: ["latin"],
  weight: "400",
});

export const metadata: Metadata = {
  title: {
    default: "PaperBoxd - Your Reading Universe",
    template: "%s | PaperBoxd"
  },
  description: "Track, organize, and share the books you love. Discover personalized book recommendations, connect with fellow readers, and build your reading community.",
  keywords: [
    'book tracking',
    'reading list',
    'book social network',
    'goodreads alternative',
    'letterboxd for books',
    'book recommendations',
    'reading tracker',
    'book diary',
    'book reviews',
    'reading community'
  ],
  authors: [{ name: "PaperBoxd" }],
  creator: "PaperBoxd",
  publisher: "PaperBoxd",
  metadataBase: new URL('https://paperboxd.in'),
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://paperboxd.in',
    siteName: 'PaperBoxd',
    title: 'PaperBoxd - Your Reading Universe',
    description: 'Track, organize, and share the books you love. Discover personalized book recommendations and connect with fellow readers.',
    images: [
      {
        url: '/og.png',
        width: 1200,
        height: 630,
        alt: 'Paperboxd: Your shelf is waiting. Track, organize, and share the books you love.',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PaperBoxd - Your Reading Universe',
    description: 'Track, organize, and share the books you love. Like Letterboxd, but for books.',
    images: ['/og.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${playfairDisplay.variable} ${pinyonScript.variable} antialiased`}
        suppressHydrationWarning
      >
        <Script
          id="theme-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                const STORAGE_KEY = 'paperboxd-theme';
                const storedTheme = localStorage.getItem(STORAGE_KEY);
                const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                const isDark = storedTheme === 'dark' || (!storedTheme && systemPrefersDark);
                if (isDark) {
                  document.documentElement.classList.add('dark');
                } else {
                  document.documentElement.classList.remove('dark');
                }
              })();
            `,
          }}
        />
        <Providers>
          <PendingFusionRedirect />
          {children}
          <MobileDock />
          <StreakTakeover />
        </Providers>
      </body>
    </html>
  );
}
