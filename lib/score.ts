import type { ByTarget, Experiment, Target } from "../types/index.ts";
import { TARGETS } from "../types/index.ts";

export interface Score { right: number; unsure: number; wrong: number }
type Say = "likely" | "unlikely" | "unsure" | undefined;
/** What each method said about one ingredient. undefined = it wasn't used or had nothing to go on. */
export const METHODS = {
  vision: { name: "Vision AI", source: "ai", say: (e: Experiment, t: Target): Say => (e.vision?.isFood ? e.vision.targets[t].verdict : undefined) },
  photo: { name: "FoodGuard's photo AI", source: "ai", say: (e: Experiment, t: Target): Say => { const v = e.photoMatch?.verdicts[t]; return v === "untaught" ? undefined : v; } },
  sensor: { name: "Sensor match", source: "ai", say: (e: Experiment, t: Target): Say => { const v = e.sensorMatch?.verdicts[t]; return v === "untaught" ? undefined : v; } },
  database: { name: "Barcode database", source: "database", say: (e: Experiment, t: Target): Say => (!e.product?.hasIngredientList ? undefined : e.product.contains[t] ? "likely" : e.product.mayContain[t] ? "unsure" : "unlikely") },
} as const;
export type Method = keyof typeof METHODS;
/** Compares a method with what the student checked. Only checked experiments count. */
export function score(all: Experiment[], m: Method): ByTarget<Score> & { total: Score } {
  const zero = (): Score => ({ right: 0, unsure: 0, wrong: 0 }), out = { peanut: zero(), milk: zero(), wheat: zero(), total: zero() };
  for (const e of all) if (e.kind === "test" || e.kind === "teach") for (const t of TARGETS) {
    const real = e.truth.contains?.[t], said = METHODS[m].say(e, t);
    if (real == null || !said) continue;
    const k = said === "unsure" ? "unsure" : (said === "likely") === real ? "right" : "wrong";
    out[t][k]++; out.total[k]++;
  }
  return out;
}
