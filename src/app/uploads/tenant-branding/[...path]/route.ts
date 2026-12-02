import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";

const contentTypes: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  ico: "image/x-icon",
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;
  if (path.length !== 2) return NextResponse.json({ error: "Asset non trovato" }, { status: 404 });

  const [tenantId, filename] = path;
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(tenantId) || !/^(logo|logo-dark|favicon|login-background)\.(png|jpg|webp|ico)$/.test(filename)) {
    return NextResponse.json({ error: "Asset non trovato" }, { status: 404 });
  }

  const extension = filename.split(".").at(-1)!;
  const filePath = join(process.cwd(), "public", "uploads", "tenant-branding", tenantId, filename);
  try {
    const content = await readFile(filePath);
    return new Response(content, {
      headers: {
        "Content-Type": contentTypes[extension],
        "Content-Length": String(content.length),
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return NextResponse.json({ error: "Asset non trovato" }, { status: 404 });
    }
    throw error;
  }
}
