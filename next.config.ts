import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // PGlite loads its WebAssembly and data files from its own package folder, so it
  // must not be bundled.
  serverExternalPackages: ["@electric-sql/pglite"],
  // The API applies the SQL migrations in ./drizzle at startup; ship them with the functions.
  outputFileTracingIncludes: {
    "/api/**": ["./drizzle/**/*"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
