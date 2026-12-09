import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") || "").trim().slice(0, 100);
  if (query.length < 2) {
    return NextResponse.json({ foods: [], note: "Enter at least two characters." });
  }

  const apiKey = process.env.FDC_API_KEY || "DEMO_KEY";
  try {
    const response = await fetch(
      "https://api.nal.usda.gov/fdc/v1/foods/search?api_key=" + encodeURIComponent(apiKey),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, pageSize: 8 }),
        next: { revalidate: 3600 }
      }
    );
    if (!response.ok) {
      return NextResponse.json({ foods: [], note: "USDA FoodData Central returned " + response.status + "." });
    }
    const body = await response.json();
    return NextResponse.json({
      foods: Array.isArray(body.foods) ? body.foods : [],
      note: process.env.FDC_API_KEY
        ? "Results from USDA FoodData Central."
        : "Using USDA DEMO_KEY. Add your own FDC_API_KEY in Vercel to avoid the low demo quota."
    });
  } catch {
    return NextResponse.json({ foods: [], note: "USDA FoodData Central could not be reached." });
  }
}