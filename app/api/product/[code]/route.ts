import { checkCode } from "@/lib/barcode";
import { toProduct } from "@/lib/ingredients";
import { ApiError, fail, getJson, limit, USER_AGENT } from "@/lib/server";

const FIELDS = "product_name,product_name_en,brands,allergens_tags,traces_tags,ingredients_text,ingredients_text_en,image_front_small_url";
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    limit(req, "product", 30);
    const code = checkCode((await params).code);
    if (!code) throw new ApiError(400, "That barcode number doesn't look right. Check every digit.");
    const { body } = await getJson(`${process.env.OFF_BASE ?? "https://world.openfoodfacts.org"}/api/v2/product/${code}.json?fields=${FIELDS}`, { headers: { "User-Agent": USER_AGENT }, next: { revalidate: 86_400 } }, "Open Food Facts");
    const p = (body as { product?: Record<string, unknown> } | null)?.product;
    if (!p) throw new ApiError(404, `${code} isn't in Open Food Facts. Read the package instead.`);
    return Response.json(toProduct(code, p));
  } catch (e) { return fail(e); }
}
