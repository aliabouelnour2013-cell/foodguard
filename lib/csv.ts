import type { Experiment } from "../types/index.ts";
import { TARGETS } from "../types/index.ts";
import { COLOR_NM, HEAT_C, IR_NM } from "./sensors.ts";

type Cell = string | number | boolean | undefined | null;
function cell(v: Cell) {
  if (v == null) return "";
  let s = typeof v === "boolean" ? (v ? "1" : "0") : String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;          // stops a spreadsheet running it as a formula
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
/** Column names start with where the number came from: measured, ai, database or result. */
const COLUMNS: [string, (e: Experiment) => Cell][] = [
  ["id", e => e.id], ["time", e => e.createdAt], ["kind", e => e.kind], ["food", e => e.food], ["category", e => e.category], ["notes", e => e.notes], ["days_open", e => e.daysOpen],
  ...TARGETS.map((t): [string, (e: Experiment) => Cell] => [`result_has_${t}`, e => e.truth.contains?.[t]]), ["result_mold_seen", e => e.truth.moldSeen],
  ["ai_vision_model", e => e.vision?.model], ["ai_vision_food", e => e.vision?.foods[0]?.name], ["ai_vision_food_confidence", e => e.vision?.foods[0]?.confidence],
  ...TARGETS.flatMap((t): [string, (e: Experiment) => Cell][] => [[`ai_vision_${t}`, e => e.vision?.targets[t].verdict], [`ai_vision_${t}_confidence`, e => e.vision?.targets[t].confidence]]),
  ...TARGETS.map((t): [string, (e: Experiment) => Cell] => [`ai_photo_match_${t}`, e => e.photoMatch?.verdicts[t]]),
  ...TARGETS.map((t): [string, (e: Experiment) => Cell] => [`ai_sensor_match_${t}`, e => e.sensorMatch?.verdicts[t]]),
  ["database_barcode", e => e.product?.code], ["database_product", e => e.product?.name],
  ...TARGETS.map((t): [string, (e: Experiment) => Cell] => [`database_${t}`, e => (e.product ? (e.product.contains[t] ? "listed" : e.product.mayContain[t] ? "may contain" : e.product.hasIngredientList ? "not listed" : "no list") : undefined)]),
  ["database_usda_food", e => e.nutrition?.foods[0]?.name], ["database_fda_recalls_found", e => e.recalls?.total],
  ["measured_device", e => e.measured?.device],
  ...(["food", "white", "empty"] as const).flatMap(w => { const l = (e: Experiment) => (w === "food" ? e.measured?.light : e.measured?.light?.[w]); return [
    ...IR_NM.map((n, i): [string, (e: Experiment) => Cell] => [`measured_ir${n}_${w}_mV`, e => l(e)?.ir[i]]), ...COLOR_NM.map((n, i): [string, (e: Experiment) => Cell] => [`measured_color${n}_${w}`, e => l(e)?.col?.[i]])]; }),
  ...(["base", "sample"] as const).flatMap(w => HEAT_C.map((h, i): [string, (e: Experiment) => Cell] => [`measured_smell${h}C_${w === "base" ? "empty_jar" : "food"}_ohm`, e => e.measured?.smell?.[w][i]])),
  ["measured_temp_C", e => e.measured?.smell?.tempC], ["measured_humidity_pct", e => e.measured?.smell?.humidity], ["measured_smell_warmed_up", e => e.measured?.smell?.warm], ["measured_room_light_leak", e => e.measured?.light?.leak],
  ["measured_other_sensors", e => e.measured?.other?.map(o => `${o.key}=${o.value}${o.unit ? ` ${o.unit}` : ""}`).join("; ")],
];
export const toCsv = (rows: Experiment[]) => [COLUMNS.map(c => c[0]), ...rows.map(e => COLUMNS.map(c => c[1](e)))].map(r => r.map(cell).join(",")).join("\r\n");
