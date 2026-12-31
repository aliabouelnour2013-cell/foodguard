import { fail, ApiError, getJson, limit } from "@/lib/server";
import type { NutritionResult } from "@/types";

const WANT: Record<string, string> = { "208": "Energy", "203": "Protein", "204": "Total fat", "205": "Carbohydrate", "269": "Sugars", "291": "Fiber", "307": "Sodium", "255": "Water" };
interface UsdaFood { fdcId: number; description?: string; brandOwner?: string; brandName?: string; dataType?: string; servingSize?: number; servingSizeUnit?: string; ingredients?: string; foodNutrients?: { nutrientNumber?: string; unitName?: string; value?: number }[] }
export async function GET(req: Request) {
  try {
    limit(req, "nutrition", 20);
    const query = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 100);
    if (query.length < 2) throw new ApiError(400, "Type a food to look up.");
    const { body } = await getJson(`${process.env.USDA_BASE ?? "https://api.nal.usda.gov"}/fdc/v1/foods/search?api_key=${encodeURIComponent(process.env.USDA_API_KEY || "DEMO_KEY")}`,
      { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query, pageSize: 6 }), next: { revalidate: 86_400 } }, "USDA FoodData Central");
    const foods = ((body as { foods?: UsdaFood[] } | null)?.foods ?? []).map(f => ({
      fdcId: f.fdcId, name: f.description ?? "Unnamed food", brand: f.brandName || f.brandOwner || undefined, type: f.dataType ?? "", serving: f.servingSize ? `${Math.round(f.servingSize)} ${f.servingSizeUnit ?? ""}`.trim() : undefined, ingredients: f.ingredients?.slice(0, 2000),
      nutrients: Object.entries(WANT).flatMap(([n, name]) => { const x = f.foodNutrients?.find(v => v.nutrientNumber === n); return x?.value == null ? [] : [{ name, amount: x.value, unit: (x.unitName ?? "").toLowerCase() }]; }),
    }));
    return Response.json({ source: "USDA FoodData Central", at: new Date().toISOString(), query, foods } satisfies NutritionResult);
  } catch (e) { return fail(e); }
}
