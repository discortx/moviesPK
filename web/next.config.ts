import type { NextConfig } from "next";

/** The rule that tells the browser what this site may load. Everything else is blocked. */
function contentSecurityPolicy(): string {
  const imageBase = process.env.NEXT_PUBLIC_IMAGE_BASE?.trim();
  const imageHost = imageBase ? new URL(imageBase).origin : "";
  // Next.js writes small scripts inside the page, and its development tools use eval.
  const evalInDevelopment = process.env.NODE_ENV === "development" ? "'unsafe-eval'" : "";
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' ${evalInDevelopment}`,
    `img-src 'self' data: ${imageHost}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ].join("; ");
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: { unoptimized: true }, // our images already have the right sizes
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy() },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
        ],
      },
    ];
  },
  // Old addresses still work. "permanent: false" so browsers do not remember these forever.
  async redirects() {
    return [
      { source: "/near-me", destination: "/cinemas", permanent: false },
      { source: "/ur", destination: "/", permanent: false },
      { source: "/ur/:path*", destination: "/:path*", permanent: false },
      { source: "/en", destination: "/", permanent: false },
      { source: "/en/:path*", destination: "/:path*", permanent: false },
    ];
  },
  // The website's /api addresses are answered by the API project.
  async rewrites() {
    const api = process.env.API_ORIGIN;
    return api ? [{ source: "/api/:path*", destination: `${api}/api/:path*` }] : [];
  },
};

export default nextConfig;
