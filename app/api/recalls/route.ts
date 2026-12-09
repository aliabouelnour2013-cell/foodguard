import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") || "").trim()
    .replace(/[^a-zA-Z0-9\s&'-]/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, 90);

  if (query.length < 3) {
    return NextResponse.json({ results: [], note: "Enter a product name with at least three characters." });
  }

  const safePhrase = query.replace(/"/g, "");
  const url = new URL("https://api.fda.gov/food/enforcement.json");
  url.searchParams.set("search", 'product_description:"' + safePhrase + '"');
  url.searchParams.set("limit", "10");
  url.searchParams.set("sort", "report_date:desc");

  try {
    const response = await fetch(url, { next: { revalidate: 3600 } });
    const body = await response.json();
    if (response.status === 404) {
      return NextResponse.json({
        results: [],
        note: "No matching FDA food-enforcement records were returned. This does not prove the product has never been recalled."
      });
    }
    if (!response.ok) {
      return NextResponse.json({ results: [], note: "FDA data service returned " + response.status + "." });
    }

    const results = Array.isArray(body.results) ? body.results.map((item: Record<string, unknown>) => ({
      recallNumber: item.recall_number ?? "",
      reportDate: item.report_date ?? "",
      productDescription: item.product_description ?? "",
      recallingFirm: item.recalling_firm ?? "",
      reason: item.reason_for_recall ?? "",
      codeInfo: item.code_info ?? "",
      classification: item.classification ?? "",
      distribution: item.distribution_pattern ?? "",
      status: item.status ?? ""
    })) : [];

    return NextResponse.json({
      results,
      note: "FDA food enforcement records are updated weekly. Match the product, brand, lot code, and dates carefully; this search is not a real-time safety clearance.",
      retrievedAt: new Date().toISOString()
    });
  } catch {
    return NextResponse.json({ results: [], note: "The FDA data service could not be reached. Try again later." });
  }
}