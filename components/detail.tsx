"use client";
import type { Experiment } from "@/types";
import { MatchView, MeasuredView, MoldView, NutritionView, ProductView, RecallsView, VisionView } from "./views";

/** Everything one experiment holds, each part labeled with where it came from. */
export function Detail({ e, all }: { e: Experiment; all: Experiment[] }) {
  const fresh = all.filter(x => x.kind === "fresh" && x.food.trim().toLowerCase() === e.food.trim().toLowerCase()).flatMap(x => x.measured?.smell ?? []);
  return <div className="grid gap-5">
    {(e.photo || e.samplePhoto) && <div className="grid grid-cols-2 gap-3">{([[e.photo, "Food as purchased"], [e.samplePhoto, "Prepared test sample"]] as const).map(([p, n]) => p && <figure key={n} className="grid gap-1"><img src={p} alt={n} loading="lazy" className="aspect-[4/3] w-full rounded-xl bg-panel object-contain" /><figcaption className="text-sm text-soft">{n}</figcaption></figure>)}</div>}
    <div className="grid items-start gap-5 md:grid-cols-2">{e.measured && <MeasuredView m={e.measured} />}{e.vision && <VisionView v={e.vision} />}{e.photoMatch && <MatchView m={e.photoMatch} />}{e.sensorMatch && <MatchView m={e.sensorMatch} />}{e.kind === "mold" && e.measured?.smell && <MoldView now={e.measured.smell} fresh={fresh} />}{e.product && <ProductView p={e.product} />}{e.nutrition && <NutritionView n={e.nutrition} />}{e.recalls && <RecallsView r={e.recalls} />}</div>
  </div>;
}
