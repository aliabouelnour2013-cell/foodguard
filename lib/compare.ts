import type { ByTarget, Experiment, MatchResult, Measurement, Target, Verdict } from "../types/index.ts";
import { TARGETS } from "../types/index.ts";
import { byTarget } from "./ingredients.ts";
import { unpack } from "./photo-ai.ts";
import { features, mean, type Features } from "./sensors.ts";

export const NEIGHBOURS = 3, NEED_WITH = 3, NEED_WITHOUT = 3;
type Known = Experiment & { truth: { contains: Partial<ByTarget<boolean>> } };
/** Only foods whose real contents the student filled in can teach the AI. */
export const taught = (all: Experiment[]) => all.filter((e): e is Known => (e.kind === "teach" || e.kind === "test") && TARGETS.every(t => e.truth.contains?.[t] != null));

function decide(kind: MatchResult["kind"], ranked: { e: Known; d: number }[], unfamiliar: boolean, known: Known[]): MatchResult {
  const near = ranked.slice(0, NEIGHBOURS);
  const votes = (t: Target) => near.filter(n => n.e.truth.contains[t]).length;
  const verdict = (t: Target): Verdict => {
    const yes = known.filter(k => k.truth.contains[t]).length;
    if (yes < NEED_WITH || known.length - yes < NEED_WITHOUT) return "untaught";
    return votes(t) * 2 > near.length ? "likely" : "unlikely";                              // always a best guess: most of the closest foods win
  };
  return { at: new Date().toISOString(), kind, verdicts: byTarget(verdict), votes: byTarget(votes), closest: near.map(n => n.e.food), unfamiliar, known: known.length };
}
const usual = (gaps: number[]) => [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length * 0.75)] ?? 0;

export function matchPhoto(vector: string, all: Experiment[]): MatchResult {
  const known = taught(all).filter(e => e.photoVector), v = unpack(vector), vs = known.map(k => unpack(k.photoVector!));
  const gap = (a: Float32Array, b: Float32Array) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]! * b[i]!; return 1 - s; };
  const ranked = known.map((e, i) => ({ e, d: gap(v, vs[i]!) })).sort((a, b) => a.d - b.d);
  const gaps = vs.length > 1 ? vs.map((a, i) => Math.min(...vs.filter((_, j) => j !== i).map(b => gap(a, b)))) : [];
  return decide("photo", ranked, gaps.length > 0 && ranked[0]!.d > 1.3 * Math.max(usual(gaps), 0.08), known);
}

const NOISE = { ir: 0.01, col: 0.02, smell: 0.1 } as const;
export function matchSensors(m: Measurement, all: Experiment[]): MatchResult {
  const f = features(m), keys = (["ir", "col", "smell"] as const).filter(k => f[k]);
  const known = taught(all).map(e => ({ e, f: features(e.measured) })).filter(x => keys.some(k => x.f[k]));
  const spread: Partial<Record<keyof Features, number[]>> = {};
  for (const k of keys) {
    const rows = known.map(x => x.f[k]).filter((r): r is number[] => !!r); if (rows.length < 2) continue;
    spread[k] = rows[0]!.map((_, i) => { const c = rows.map(r => r[i]!), avg = mean(c); return Math.max(Math.sqrt(mean(c.map(x => (x - avg) ** 2))), NOISE[k]); });
  }
  const gap = (a: Features, b: Features) => {                                              // each kind of sensor counts the same
    const parts = keys.flatMap(k => (spread[k] && a[k] && b[k] ? [mean(a[k]!.map((x, i) => ((x - b[k]![i]!) / spread[k]![i]!) ** 2))] : []));
    return parts.length ? Math.sqrt(mean(parts)) : Infinity;
  };
  const ranked = known.map(x => ({ e: x.e, d: gap(f, x.f) })).sort((a, b) => a.d - b.d);
  const gaps = known.length > 1 ? known.map(a => Math.min(...known.filter(b => b !== a).map(b => gap(a.f, b.f)))) : [];
  return decide("sensor", ranked, gaps.length > 0 && ranked[0]!.d > 2.5 * Math.max(usual(gaps), 0.15), known.map(x => x.e));
}
