import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checkCode, expandUpcE } from "../lib/barcode.ts";
import { matchPhoto, matchSensors } from "../lib/compare.ts";
import { toCsv } from "../lib/csv.ts";
import { listTargets, readIngredients, toProduct } from "../lib/ingredients.ts";
import { NET_SIZE, pack, parseNet, runNet } from "../lib/photo-ai.ts";
import { averageScans, isLeaking, smellRatio } from "../lib/sensors.ts";
import type { Experiment, LightReading } from "../types/index.ts";

const read = (t: string, a: string[] = [], m: string[] = []) => { const r = readIngredients(t, a, m); return [listTargets(r.contains).join("+"), listTargets(r.mayContain).join("+"), r.glutenListed].join("|"); };
test("ingredient lists", () => {
  const cases: [string, string, string[]?, string[]?][] = [
    ["Roasted peanuts, sugar, salt", "peanut||false"], ["Sugar, cocoa butter, coconut milk, almond butter", "||false"], ["Buckwheat flour, water", "||false"],
    ["Enriched flour (wheat flour, niacin), whey, salt", "milk+wheat||false"], ["Oats, honey. May contain peanuts, milk and wheat.", "|peanut+milk+wheat|false"],
    ["Rice. Made in a facility that also processes wheat and milk", "|milk+wheat|false"], ["Peanut butter", "peanut||false"], ["Dairy-free, milk-free spread: sunflower oil", "||false"],
    ["Barley malt", "||true", ["en:gluten"]], ["Weizenmehl", "||true", ["en:gluten"]], ["Skimmed _milk_ powder, _wheat_ flour", "milk+wheat||false"],
    ["Milk chocolate, peanuts, contains traces of wheat", "peanut+milk|wheat|false"], ["Sucre", "milk|peanut|false", ["en:milk"], ["en:peanuts"]], ["", "||false"]];
  for (const [t, want, a, m] of cases) assert.equal(read(t, a, m), want, t);
});
test("barcodes", () => {
  assert.equal(checkCode("012345678905"), "0012345678905"); assert.equal(checkCode("0 12345 67890 5"), "0012345678905");
  assert.equal(checkCode("012345678904"), null); assert.equal(checkCode("4006381333931"), "4006381333931"); assert.equal(checkCode("abc"), null);
  assert.equal(expandUpcE("04252614"), "0042100005264");
});
test("odd database answers don't break it", () => {
  const p = toProduct("1", { product_name: 5, brands: null, allergens_tags: "x", image_front_small_url: "https://evil.example/x.png" });
  assert.equal(p.name, "Unnamed product"); assert.equal(p.image, undefined); assert.equal(p.hasIngredientList, false);
});
const light = (ir: number[]): LightReading => ({ ir, at: "", scans: 4, leak: false });
const exp = (food: string, c: string[], ir: number[], photoVector?: string): Experiment => ({ id: food + Math.random(), createdAt: "2026-12-31T00:00:00Z", kind: "teach", food, notes: "", photoVector,
  truth: { contains: { peanut: c.includes("peanut"), milk: c.includes("milk"), wheat: c.includes("wheat") } }, measured: { device: "test", light: { ...light(ir), white: light([960, 480, 310]), empty: light([70, 38, 24]) } } });
const j = () => 1 + (Math.random() - 0.5) * 0.01;
const pb = () => [560 * j(), 312 * j(), 173 * j()], yog = () => [515 * j(), 82 * j(), 87 * j()], bread = () => [693 * j(), 268 * j(), 196 * j()];
test("sensor match", () => {
  const all = [0, 1, 2].flatMap(() => [exp("Peanut butter", ["peanut"], pb()), exp("Yogurt", ["milk"], yog()), exp("Bread", ["wheat"], bread())]);
  const m = matchSensors(exp("?", [], pb()).measured!, all);
  assert.deepEqual(m.verdicts, { peanut: "likely", milk: "unlikely", wheat: "unlikely" }); assert.deepEqual(m.closest, ["Peanut butter", "Peanut butter", "Peanut butter"]);
  assert.equal(matchSensors(exp("?", [], [900, 60, 290]).measured!, all).unfamiliar, true);
  const odd = matchSensors(exp("?", [], [900, 60, 290]).measured!, all); assert.ok(Object.values(odd.verdicts).every(v => v === "likely" || v === "unlikely"), "always a best guess");
  assert.deepEqual(m.votes, { peanut: 3, milk: 0, wheat: 0 });
  assert.equal(matchSensors(exp("?", [], pb()).measured!, []).verdicts.peanut, "untaught");
  assert.equal(matchSensors(exp("?", [], pb()).measured!, all.map(e => ({ ...e, truth: {} }))).known, 0, "foods without a real answer never teach it");
});
test("photo AI matches the original network", async () => {
  const b = readFileSync("public/models/foodnet.bin"), net = parseNet(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer);
  const px = new Uint8Array(NET_SIZE * NET_SIZE * 4).map((_, i) => (i % 4 === 3 ? 255 : (i * 7) % 256)), v = await runNet(net, px);
  assert.equal(v.length, 512); assert.ok(Math.abs(v.reduce((s, x) => s + x * x, 0) - 1) < 1e-3);
  const p = pack(v), all = [0, 1, 2].flatMap(() => [exp("A", ["milk"], pb(), p), exp("B", [], pb(), pack(v.map((x, i) => (i % 2 ? x : 0))))]);
  assert.equal(matchPhoto(p, all).verdicts.milk, "likely");
});
test("room light and smell", () => {
  const s = { ir: [1, 2, 3], dark: [0, 0, 0], bias: 300, clip: [false, false, false] };
  assert.equal(isLeaking(s), false); assert.equal(isLeaking({ ...s, dark: [90, 90, 90] }), true); assert.equal(averageScans([s, s]).scans, 2);
  const smell = (k: number) => ({ base: [100, 100, 100, 100, 100], sample: [100, 100, 100, 100, 100].map(x => x / k), tempC: 22, humidity: 40, at: "", warm: true });
  assert.ok(Math.abs(smellRatio(smell(4), [smell(2), smell(2)]) - 2) < 1e-9);
});
test("CSV is safe and lines up", () => {
  const csv = toCsv([{ ...exp('=HYPERLINK("x")', ["milk"], pb()), notes: 'a "quote", and\nnew line' }]), [head] = csv.split("\r\n");
  assert.ok(csv.includes(`"'=HYPERLINK(""x"")"`)); assert.ok(csv.includes('"a ""quote"", and\nnew line"')); assert.ok(head!.split(",").length > 50);
});
test("scores count only checked foods", async () => {
  const { score } = await import("../lib/score.ts");
  const v = (x: string) => ({ verdict: x, confidence: "high", why: "" }), e = { ...exp("a", ["milk"], pb()), vision: { isFood: true, targets: { peanut: v("unlikely"), milk: v("likely"), wheat: v("unsure") } } } as never;
  assert.deepEqual(score([e], "vision").total, { right: 2, unsure: 1, wrong: 0 });
  assert.deepEqual(score([{ ...(e as object), truth: {} } as never], "vision").total, { right: 0, unsure: 0, wrong: 0 });
});
