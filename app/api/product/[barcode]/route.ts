import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ barcode: string }> }) {
  const params = await context.params;
  const barcode = params.barcode.replace(/\D/g, "");
  if (!/^\d{8,14}$/.test(barcode)) {
    return NextResponse.json({ error: "Enter a valid 8–14 digit barcode." }, { status: 400 });
  }

  const fields = [
    "code", "product_name", "product_name_en", "brands", "quantity", "serving_size",
    "ingredients_text", "ingredients_text_en", "allergens", "allergens_tags",
    "traces", "traces_tags", "labels", "labels_tags", "categories",
    "nutriments", "image_url", "countries", "last_modified_t",
    "data_quality_tags", "completeness"
  ].join(",");

  let openFoodFacts: unknown = null;
  let openFoodFactsError: string | null = null;
  try {
    const url = "https://world.openfoodfacts.org/api/v2/product/" + barcode + ".json?fields=" + fields;
    const response = await fetch(url, {
      headers: { "User-Agent": "FoodGuardResearch/1.0 (science fair prototype)" },
      next: { revalidate: 3600 }
    });
    if (!response.ok) throw new Error("Open Food Facts returned " + response.status);
    const body = await response.json();
    if (body.status === 1 && body.product) openFoodFacts = body.product;
    else openFoodFactsError = "No product record was found for this barcode in Open Food Facts.";
  } catch (error) {
    openFoodFactsError = error instanceof Error ? error.message : "Open Food Facts could not be reached.";
  }

  let usdaMatches: unknown[] = [];
  let usdaNote = "USDA lookup was not available.";
  try {
    const apiKey = process.env.FDC_API_KEY || "DEMO_KEY";
    const response = await fetch(
      "https://api.nal.usda.gov/fdc/v1/foods/search?api_key=" + encodeURIComponent(apiKey),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: barcode, dataType: ["Branded"], pageSize: 5 }),
        next: { revalidate: 3600 }
      }
    );
    if (response.ok) {
      const body = await response.json();
      usdaMatches = Array.isArray(body.foods) ? body.foods : [];
      usdaNote = process.env.FDC_API_KEY
        ? "USDA FoodData Central search completed."
        : "USDA search used its public DEMO_KEY quota. Add FDC_API_KEY in Vercel for normal project usage.";
    } else {
      usdaNote = "USDA FoodData Central returned " + response.status + ".";
    }
  } catch {
    usdaNote = "USDA FoodData Central could not be reached.";
  }

  return NextResponse.json({
    barcode,
    openFoodFacts,
    openFoodFactsError,
    usdaMatches,
    usdaNote,
    sources: { openFoodFacts: "https://world.openfoodfacts.org/", usda: "https://fdc.nal.usda.gov/" },
    retrievedAt: new Date().toISOString()
  });
}