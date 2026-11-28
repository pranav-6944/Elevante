import { NextResponse } from "next/server";
import { queryOne } from "@/lib/db/d1";
import { getStoredObject } from "@/lib/storage/blobs";

export async function GET(_request: Request, context: { params: Promise<{ key: string[] }> }) {
  try {
    const { key: segments } = await context.params;
    const storagePath = (segments ?? []).join("/");

    if (!storagePath || storagePath.includes("..") || storagePath.includes("\\")) {
      return NextResponse.json({ error: "Invalid media path." }, { status: 400 });
    }

    // Only serve registered public-media assets, never private project buckets.
    const registered = await queryOne<{ id: string; mime_type: string; file_name: string }>(
      `SELECT id, mime_type, file_name FROM media_assets WHERE bucket = 'public-media' AND storage_path = ?1`,
      [storagePath]
    );

    if (!registered) {
      return NextResponse.json({ error: "Media asset not found." }, { status: 404 });
    }

    const stored = await getStoredObject({ bucket: "public-media", key: storagePath });
    if (!stored) {
      return NextResponse.json({ error: "Media blob not found." }, { status: 404 });
    }

    const safeMime = registered.mime_type || stored.contentType;
    const disposition = safeMime === "application/pdf" ? "inline" : "inline";

    return new NextResponse(stored.stream, {
      status: 200,
      headers: {
        "Content-Type": safeMime,
        "Content-Length": String(stored.sizeBytes),
        "Content-Disposition": `${disposition}; filename="${registered.file_name.replace(/["\r\n]/g, "")}"`,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "Unable to load media asset." }, { status: 500 });
  }
}
