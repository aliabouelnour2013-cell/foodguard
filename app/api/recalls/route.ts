import { ApiError, fail, getJson, limit } from "@/lib/server";
import type { RecallResult } from "@/types";

export async function GET(req: Request) {
  try {
    limit(req, "recalls", 20);
    const query = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
    const words = (query.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []).filter(w => !["the", "and", "with", "for"].includes(w)).slice(0, 4);
    if (!words.length) throw new ApiError(400, "Type a food or brand to check.");
    const search = `(${words.map(w => `(product_description:${w}+recalling_firm:${w})`).join("+AND+")})`, key = process.env.OPENFDA_API_KEY;
    const { status, body } = await getJson(`${process.env.FDA_BASE ?? "https://api.fda.gov"}/food/enforcement.json?search=${search}&sort=report_date:desc&limit=8${key ? `&api_key=${encodeURIComponent(key)}` : ""}`, { next: { revalidate: 3600 } }, "openFDA");
    const b = body as { meta?: { results?: { total?: number } }; results?: Record<string, string>[] } | null;
    return Response.json({
      source: "openFDA", at: new Date().toISOString(), query, total: status === 404 ? 0 : b?.meta?.results?.total ?? 0,
      recalls: (b?.results ?? []).map(r => ({ number: r.recall_number ?? "", date: (r.report_date ?? "").replace(/^(\d{4})(\d\d)(\d\d)$/, "$1-$2-$3"), status: r.status ?? "", classification: r.classification ?? "", firm: r.recalling_firm ?? "", product: (r.product_description ?? "").slice(0, 400), reason: (r.reason_for_recall ?? "").slice(0, 400), codes: (r.code_info ?? "").slice(0, 300) || undefined })),
    } satisfies RecallResult);
  } catch (e) { return fail(e); }
}
