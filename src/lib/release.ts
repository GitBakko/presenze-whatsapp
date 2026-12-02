import pkg from "../../package.json" with { type: "json" };

export const APP_VERSION = pkg.version;

export function getReleaseId(): string {
  return process.env.APP_RELEASE_ID ?? "development";
}
