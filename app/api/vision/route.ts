import { ApiError, fail, limit, sameSite } from "@/lib/server";
import { look } from "@/lib/vision";
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    sameSite(req); limit(req, "vision", 6);
    const mime = req.headers.get("content-type") ?? "";
    if (!["image/jpeg", "image/png", "image/webp"].includes(mime)) throw new ApiError(415, "Send a JPG, PNG or WebP photo.");
    const buf = Buffer.from(await req.arrayBuffer());
    if (buf.length < 100 || buf.length > 4_000_000) throw new ApiError(413, "That photo is too big or empty.");
    return Response.json(await look(req, mime, buf.toString("base64")));
  } catch (e) { return fail(e); }
}
