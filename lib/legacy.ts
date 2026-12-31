import type { Experiment } from "@/types";

/** Experiments saved by the first version of this website. They are copied over, and the old copy is left alone. */
interface Old { id: string; name?: string; category?: string; createdAt?: string; notes?: string; foodPhotoData?: string | null; samplePhotoData?: string | null; barcode?: string; productName?: string; ingredientText?: string }
export async function oldExperiments(): Promise<Experiment[]> {
  if (!(await indexedDB.databases?.())?.some(d => d.name === "foodguard-research")) return [];
  const rows = await new Promise<Old[]>(ok => {
    const r = indexedDB.open("foodguard-research"); r.onerror = () => ok([]);
    r.onsuccess = () => { const d = r.result; if (!d.objectStoreNames.contains("experiments")) { d.close(); return ok([]); } const q = d.transaction("experiments").objectStore("experiments").getAll(); q.onsuccess = () => { d.close(); ok(q.result as Old[]); }; q.onerror = () => { d.close(); ok([]); }; };
  });
  return rows.map(o => ({
    id: crypto.randomUUID(), createdAt: o.createdAt ?? new Date().toISOString(), kind: "test", food: o.name || "Unnamed food", category: o.category, truth: {},
    notes: [o.notes, o.productName && `Product: ${o.productName}`, o.barcode && `Barcode: ${o.barcode}`, o.ingredientText && `Ingredients: ${o.ingredientText}`].filter(Boolean).join("\n"),
    photo: o.foodPhotoData ?? undefined, samplePhoto: o.samplePhotoData ?? undefined,
  }));
}
