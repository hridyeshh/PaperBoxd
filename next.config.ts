import type { NextConfig } from "next";

// Every page: no framing by other sites (clickjacking), no MIME sniffing, HTTPS only once seen, no full URLs in the
// Referer sent elsewhere, and no camera, microphone or location. The same set as stickynotes.
const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Retired pages: activity lives in the bell, lists on each profile's Lists tab.
  async redirects() {
    return [
      { source: "/activity", destination: "/", permanent: false },
      { source: "/lists", destination: "/", permanent: false },
    ];
  },
  // The association file has no extension; iOS only accepts it as JSON.
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/.well-known/apple-app-site-association",
        headers: [{ key: "Content-Type", value: "application/json" }],
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "books.google.com",
      },
      {
        protocol: "http",
        hostname: "books.google.com",
      },
      {
        protocol: "https",
        hostname: "covers.openlibrary.org",
      },
      {
        protocol: "http",
        hostname: "covers.openlibrary.org",
      },
      {
        protocol: "https",
        hostname: "images.isbndb.com",
      },
      {
        protocol: "https",
        hostname: "covers.isbndb.com",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      {
        protocol: "https",
        hostname: "i.pravatar.cc",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
      {
        protocol: "https",
        hostname: "upload.wikimedia.org",
        pathname: "/wikipedia/**",
      },
    ],
    // Disable image optimization for external book covers to prevent blur
    // Book cover images from APIs are already optimized and small
    // Next.js optimization can reduce quality and cause blur
    unoptimized: false, // Keep optimization enabled globally
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    // Use high quality for all images
    minimumCacheTTL: 60 * 60 * 24 * 30, // Cache for 30 days
  },
};

export default nextConfig;
