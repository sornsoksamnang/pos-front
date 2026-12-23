import type { NextConfig } from "next";

// Every request to /api/* is forwarded to the Spring Boot backend, so the browser
// only ever talks to this origin and we don't depend on CORS in development.
const apiOrigin = process.env.POS_API_URL ?? "http://localhost:8080";

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
    // The whole app renders in the browser only (the session lives in localStorage, see
    // components/session-provider.tsx), so the default dev check that every page renders
    // on the server always fails. Only validate segments that export `instant` themselves.
    instantInsights: {
      validationLevel: "manual-warning",
    },
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiOrigin}/:path*` }];
  },
};

export default nextConfig;
