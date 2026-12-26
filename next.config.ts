import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep links to the old HTML site working.
  async redirects() {
    return [
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/issues.html", destination: "/issues", permanent: true },
      { source: "/blog.html", destination: "/docket", permanent: true },
      { source: "/masthead.html", destination: "/masthead", permanent: true },
      { source: "/get-involved.html", destination: "/join", permanent: true },
      { source: "/contact.html", destination: "/contact", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
    ];
  },
};

export default nextConfig;
