import type { LightReading, Measurement, Scan, SmellReading } from "../types/index.ts";

/** Starting guesses, not tested values. Change them once there are real measurements. */
export const TUNING = {
  scansPerFood: 4,        // light scans per food, a quarter turn apart
  emptySeconds: 60,       // empty-jar smell recording
  smellSeconds: 120,      // food smell recording
  zeroMinutes: 30,        // redo the white and empty readings after this long
  warmMinutes: 30,        // smell sensor warm-up
  leakMv: 40,             // light sensor reading with every light off: above this, room light is getting in
  leakColor: 0.3,         // the same check for the color sensor, as a share of its own light
  moldSome: 1.5, moldLots: 2.1, // smell this many times stronger than fresh
};
export const IR_NM = [1200, 1450, 1650], COLOR_NM = [415, 445, 480, 515, 555, 590, 630, 680], HEAT_C = [300, 325, 350, 375, 400];

export const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const columns = (rows: number[][]) => rows[0]!.map((_, i) => Math.round(mean(rows.map(r => r[i]!)) * 100) / 100);

export function isLeaking(s: Scan) {
  const lit = (s.col ?? []).reduce((x, y) => x + Math.max(y, 0), 0);
  return s.dark.some(d => d > TUNING.leakMv) || (s.colOff != null && s.colOff > 800 && s.colOff > TUNING.leakColor * lit);
}
export const isClipped = (s: Scan) => s.clip.some(Boolean) || !!s.colFull;
export function averageScans(scans: Scan[]): LightReading {
  const col = scans.every(s => s.col) ? columns(scans.map(s => s.col!)) : undefined;
  return { ir: columns(scans.map(s => s.ir)), col, gain: scans[0]!.gain, at: new Date().toISOString(), scans: scans.length, leak: scans.some(isLeaking) };
}

/** How much light the food soaks up compared with the white target. Bigger = darker. */
export function absorb(food: number[], white: number[], empty: number[]): number[] | null {
  const out = food.map((f, i) => { const span = white[i]! - empty[i]!; return span > 0 ? -Math.log10(Math.max((f - empty[i]!) / span, 0.003)) : NaN; });
  return out.some(Number.isNaN) ? null : out;
}
export interface Features { ir?: number[]; col?: number[]; smell?: number[] }
export const smellChange = (s: SmellReading) => s.base.map((b, i) => Math.log(b / s.sample[i]!));   // bigger = more gas
export function features(m?: Measurement): Features {
  const out: Features = {}, l = m?.light;
  if (l) {
    const a = absorb(l.ir, l.white.ir, l.empty.ir);
    if (a) { const avg = mean(a); out.ir = a.map(x => x - avg); }                                   // keep the pattern, drop height errors
    const c = l.col && l.white.col && l.empty.col ? absorb(l.col, l.white.col, l.empty.col) : null;
    if (c) { const avg = mean(c); out.col = [...c.map(x => x - avg), avg]; }
  }
  if (m?.smell) out.smell = smellChange(m.smell);
  return out;
}
/** How many times stronger this smell is than the average of the fresh ones. */
export function smellRatio(now: SmellReading, fresh: SmellReading[]) {
  return Math.exp(mean(smellChange(now)) - mean(fresh.map(f => mean(smellChange(f)))));
}
