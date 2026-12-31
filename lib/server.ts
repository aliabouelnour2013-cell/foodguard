import "server-only";

export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }
export const fail = (e: unknown) => {
  if (e instanceof ApiError) return Response.json({ error: e.message }, { status: e.status });
  console.error(e);
  return Response.json({ error: "Something went wrong on the server. Try again." }, { status: 500 });
};

/** Simple per-visitor limit. It resets when the server restarts, which is fine for a small project. */
const hits = new Map<string, number[]>();
export function limit(req: Request, name: string, perMinute: number) {
  const who = `${name}:${req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local"}`, now = Date.now();
  const recent = (hits.get(who) ?? []).filter(t => now - t < 60_000);
  if (recent.length >= perMinute) throw new ApiError(429, "Too many tries. Wait a minute, then try again.");
  recent.push(now); hits.set(who, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (now - v.at(-1)! > 60_000) hits.delete(k);
}
/** Stops other websites from using this site's AI allowance. */
export function sameSite(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin || new URL(origin).host !== req.headers.get("host")) throw new ApiError(403, "This only works from the FoodGuard website.");
}

export async function getJson(u: string, init: RequestInit & { next?: { revalidate: number } }, who: string): Promise<{ status: number; body: unknown }> {
  let r: Response;
  try { r = await fetch(u, { ...init, signal: AbortSignal.timeout(15_000) }); } catch { throw new ApiError(502, `${who} didn't answer. Try again in a minute.`); }
  if (r.status === 429) throw new ApiError(429, `${who} is busy or the free limit ran out. Try again later.`);
  if (!r.ok && r.status !== 404) throw new ApiError(502, `${who} had a problem (${r.status}). Try again in a minute.`);
  return { status: r.status, body: await r.json().catch(() => null) };
}
export const USER_AGENT = "FoodGuard/1.0 (student science fair project)";
