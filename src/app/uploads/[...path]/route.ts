import { blobUploads, getBlobUpload } from "../../../lib/store";

/**
 * Organiser uploads (race photos, GPX) on Vercel, where they live in a private
 * Blob store. Locally they are plain files in public/uploads and never reach
 * this route.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  if (!blobUploads() || path.some((p) => p === ".." || p.includes("\\"))) return new Response(null, { status: 404 });
  const blob = await getBlobUpload(`/uploads/${path.join("/")}`);
  if (!blob) return new Response(null, { status: 404 });
  return new Response(blob.stream, {
    headers: {
      "content-type": blob.blob.contentType,
      // An organiser can replace a file under the same name, so keep the cache short.
      "cache-control": "public, max-age=3600",
    },
  });
}
