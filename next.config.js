/** @type {import('next').NextConfig} */
import { randomUUID } from "node:crypto";
import pkg from "./package.json" with { type: "json" };

const releaseId = randomUUID();

const nextConfig = {
  // Output standalone per deploy minimale su Windows Server + IIS:
  // produce `.next/standalone/` con il server.js autonomo e i soli
  // node_modules davvero necessari (~30 MB invece di ~500 MB).
  // Vedi DEPLOY-SERVER.md per la procedura completa.
  output: "standalone",
  env: {
    NEXT_PUBLIC_APP_VERSION: pkg.version,
    APP_RELEASE_ID: releaseId,
  },
};

export default nextConfig;
