/** @type {import('next').NextConfig} */
import { randomUUID } from "node:crypto";
import pkg from "./package.json" with { type: "json" };

const releaseId = randomUUID();

const payrollPdfStandaloneFiles = [
  "./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs",
  "./node_modules/@napi-rs/canvas/**/*",
  "./node_modules/@napi-rs/canvas-win32-x64-msvc/**/*",
];

const nextConfig = {
  // Output standalone per deploy minimale su Windows Server + IIS:
  // produce `.next/standalone/` con il server.js autonomo e i soli
  // node_modules davvero necessari (~30 MB invece di ~500 MB).
  // Vedi DEPLOY-SERVER.md per la procedura completa.
  output: "standalone",
  outputFileTracingIncludes: {
    "/api/settings/payroll-import/preview/route": payrollPdfStandaloneFiles,
    "/api/settings/payroll-import/confirm/route": payrollPdfStandaloneFiles,
  },
  env: {
    NEXT_PUBLIC_APP_VERSION: pkg.version,
    APP_RELEASE_ID: releaseId,
  },
};

export default nextConfig;
