import type { NextConfig } from "next";

const config: NextConfig = {
  agentRules: false,
  devIndicators: false,
  experimental: { agentUpgrade: false },
  distDir: process.env.PADEL_BUILD_DIR || ".next",
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  outputFileTracingExcludes: { "/*": ["./.pglite*/**", "./test-results/**"] },
};

export default config;
