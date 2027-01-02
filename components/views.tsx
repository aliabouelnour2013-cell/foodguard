"use client";
import { features, smellRatio, TUNING, COLOR_NM, HEAT_C, IR_NM } from "@/lib/sensors";
import { TARGETS, type ByTarget, type Level, type MatchResult, type Measurement, type NutritionResult, type Product, type RecallResult, type SmellReading, type Verdict, type VisionResult } from "@/types";
import { SourceCard, when } from "./ui";

const SURE: Record<Level, [string, number]> = { high: ["High confidence", 3], medium: ["Medium confidence", 2], low: ["Low confidence", 1] };
export const Sure = ({ level }: { level: Level }) => <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-soft"><span aria-hidden className="flex gap-0.5">{[1, 2, 3].map(i => <i key={i} className={`h-3 w-1.5 rounded-sm ${i <= SURE[level][1] ? "bg-ai" : "bg-line"}`} />)}</span>{SURE[level][0]}</span>;
const WORD: Record<Verdict, string> = { likely: "Likely", unlikely: "Unlikely", unsure: "Not sure", untaught: "Not taught yet" };
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const Rows = ({ of }: { of: (t: keyof ByTarget<unknown>) => { word: string; strong: boolean; more?: React.ReactNode } }) => <dl className="grid gap-px overflow-hidden rounded-xl border border-line bg-line">{TARGETS.map(t => { const r = of(t); return <div key={t} className="grid grid-cols-[1fr_auto] gap-x-3 bg-paper px-4 py-3"><dt className="text-lg font-bold">{cap(t)}</dt><dd className={`text-lg ${r.strong ? "font-extrabold" : "text-soft"}`}>{r.word}</dd>{r.more && <dd className="col-span-2 text-sm text-soft">{r.more}</dd>}</div>; })}</dl>;

export function VisionView({ v }: { v: VisionResult }) {
  if (!v.isFood) return <SourceCard source="ai" title="No food found in this photo" from={`Vision AI (${v.model}), ${when(v.at)}`}><p>Take another photo with the food filling the picture.</p></SourceCard>;
  return <SourceCard source="ai" title={v.foods[0] ? `Looks like ${v.foods[0].name}` : "Not sure what this is"} from={`Vision AI (${v.model}), ${when(v.at)}`}>
    <ul className="grid gap-2">{v.foods.map(f => <li key={f.name} className="flex flex-wrap justify-between gap-2"><span className="font-semibold">{cap(f.name)}</span><Sure level={f.confidence} /></li>)}</ul>
    <Rows of={t => ({ word: WORD[v.targets[t].verdict], strong: v.targets[t].verdict === "likely", more: <>{v.targets[t].why} <Sure level={v.targets[t].confidence} /></> })} />
    {v.ingredients.length > 0 && <details><summary className="cursor-pointer font-semibold">All {v.ingredients.length} predicted ingredients</summary><ul className="mt-2 grid gap-1.5">{v.ingredients.map(i => <li key={i.name} className="flex flex-wrap justify-between gap-2"><span>{cap(i.name)} <span className="text-sm text-soft">{i.visible ? "seen in the photo" : "guessed from the usual recipe"}</span></span><Sure level={i.confidence} /></li>)}</ul></details>}
    {v.note && <p className="text-sm text-soft">{v.note}</p>}
  </SourceCard>;
}
export function MatchView({ m }: { m: MatchResult }) {
  const all = TARGETS.every(t => m.verdicts[t] === "untaught"), n = m.closest.length;
  const row = (t: keyof ByTarget<unknown>) => {
    const v = m.verdicts[t], yes = m.votes?.[t];
    if (yes == null || v === "untaught") return { word: WORD[v], strong: v === "likely" };
    const weak = m.unfamiliar || (yes > 0 && yes < n);
    return { word: weak ? `Best guess: ${v}` : WORD[v], strong: v === "likely", more: `${yes} of the ${n} closest foods have it.${weak ? " This is a weak guess." : ""}` };
  };
  return <SourceCard source="ai" title={m.kind === "photo" ? "FoodGuard's own photo AI" : "FoodGuard's sensor match"} from={`Compared with ${m.known} food${m.known === 1 ? "" : "s"} you taught it`}>
    {all ? <p>It hasn&apos;t learned enough yet. Save at least 3 foods with an ingredient and 3 without it, as &quot;Teaching FoodGuard a food I know&quot;.</p> : <><Rows of={row} /><p><b>Closest:</b> {m.closest.join(", ")}</p>{m.unfamiliar && <p><b>It wasn&apos;t taught anything like this,</b> so these guesses could easily be wrong. Read the package.</p>}</>}
  </SourceCard>;
}
export function ProductView({ p }: { p: Product }) {
  return <SourceCard source="database" title={p.name} from={<>{p.brand && `${p.brand}, `}<a href={p.url} target="_blank" rel="noreferrer" className="underline underline-offset-4">{p.source}</a>, barcode {p.code}</>}>
    {p.image && <img src={p.image} alt={`Package of ${p.name}`} className="max-h-40 rounded-xl object-contain" />}
    {p.hasIngredientList ? <Rows of={t => ({ word: p.contains[t] ? "Listed" : p.mayContain[t] ? "May contain" : "Not listed", strong: p.contains[t] || p.mayContain[t], more: t === "wheat" && p.glutenListed ? "Gluten is listed. That is usually wheat, so check the package." : undefined })} /> : <p>The database has no ingredient list for this one. Read the package.</p>}
    <dl className="grid gap-3">{([["Allergens", p.allergens.join(", ")], ["Possible traces", p.traces.join(", ")], ["Ingredients", p.ingredientsText]] as const).filter(x => x[1]).map(([k, v]) => <div key={k}><dt className="text-sm font-semibold text-soft">{k}</dt><dd className="break-words">{v}</dd></div>)}</dl>
    <p className="text-sm text-soft">Volunteers fill in this database, so it can be wrong or old. The package always wins.</p>
  </SourceCard>;
}
export function NutritionView({ n }: { n: NutritionResult }) {
  return <SourceCard source="database" title="Food composition" from={<>USDA FoodData Central, search for &quot;{n.query}&quot;</>}>
    {n.foods.length ? <div className="grid gap-2">{n.foods.slice(0, 4).map((f, i) => <details key={f.fdcId} open={i === 0} className="rounded-xl border border-line px-4 py-3"><summary className="cursor-pointer font-semibold">{f.name}{f.brand && <span className="font-normal text-soft">, {f.brand}</span>}</summary>
      <table className="mt-2 w-full text-left"><caption className="text-left text-sm text-soft">Per 100 g</caption><tbody>{f.nutrients.map(x => <tr key={x.name} className="border-t border-line"><th scope="row" className="py-1.5 font-normal">{x.name}</th><td className="text-right tabular-nums">{x.amount} {x.unit}</td></tr>)}</tbody></table>{f.ingredients && <p className="mt-2 text-sm break-words"><b>Ingredients:</b> {f.ingredients}</p>}</details>)}</div> : <p>No match. Try a simpler name, such as &quot;peanut butter&quot;.</p>}
  </SourceCard>;
}
export function RecallsView({ r }: { r: RecallResult }) {
  return <SourceCard source="database" title={r.total ? `${r.total} recall report${r.total === 1 ? " mentions" : "s mention"} this` : "No recall reports matched"} from={<>FDA openFDA, search for &quot;{r.query}&quot;, checked {when(r.at)}</>}>
    {r.recalls.length > 0 && <ul className="grid gap-2">{r.recalls.map(x => <li key={x.number} className="rounded-xl border border-line px-4 py-3"><p className="flex flex-wrap justify-between gap-2 text-sm"><b>{x.classification || "Not classified"}, {x.status.toLowerCase()}</b><span className="text-soft">{x.date}</span></p><p className="mt-1 break-words">{x.reason}</p><p className="mt-1 text-sm break-words text-soft">{x.firm}: {x.product}</p>{x.codes && <p className="mt-1 text-sm break-words"><b>Lot or code:</b> {x.codes}</p>}</li>)}</ul>}
    <p className="text-sm text-soft">This matches words, not your exact package. Compare the lot code, and don&apos;t treat an empty list as proof there is no recall.</p>
  </SourceCard>;
}

/** Bars from zero, one per channel. Values are printed, so color is never the only clue. */
export function Bars({ labels, values, unit, title }: { labels: string[]; values: number[]; unit: string; title: string }) {
  const top = Math.max(...values.map(Math.abs), 1e-9);
  return <figure className="grid gap-2"><figcaption className="text-sm font-semibold">{title}</figcaption><div className="grid gap-1.5">{values.map((v, i) => <div key={labels[i]} className="grid grid-cols-[72px_minmax(0,1fr)_84px] items-center gap-2 text-sm"><span className="text-soft">{labels[i]}</span><span className="h-4 rounded-r-md bg-panel"><i className="block h-full rounded-r-md bg-measured" style={{ width: `${Math.max(0, v / top) * 100}%` }} /></span><span className="text-right tabular-nums">{Math.abs(v) >= 1000 ? Math.round(v).toLocaleString() : v.toFixed(Math.abs(v) < 10 ? 2 : 0)} {unit}</span></div>)}</div></figure>;
}
export function MeasuredView({ m }: { m: Measurement }) {
  const f = features(m), nm = (a: number[]) => a.map(x => `${x} nm`);
  return <SourceCard source="measured" title="Sensor readings" from={m.device}>
    {m.light && <><Bars title="Infrared light reflected" labels={nm(IR_NM)} values={m.light.ir} unit="mV" />{m.light.col && <Bars title="Color light reflected" labels={nm(COLOR_NM)} values={m.light.col} unit="" />}<p className="text-sm text-soft">Average of {m.light.scans} scans, {when(m.light.at)}.{m.light.leak && " Room light was getting in, so these may be off."}</p></>}
    {m.smell && <><Bars title="Smell signal at each heater step (bigger = more gas than the empty jar)" labels={HEAT_C.map(h => `${h} °C`)} values={f.smell!} unit="" /><p className="text-sm text-soft">{m.smell.tempC.toFixed(1)} °C, {m.smell.humidity.toFixed(0)}% humidity, {when(m.smell.at)}.{!m.smell.warm && " The sensor hadn't warmed up for 30 minutes."}</p></>}
    {m.other?.length ? <dl className="grid grid-cols-2 gap-2">{m.other.map(o => <div key={o.key}><dt className="text-sm text-soft">{o.key}</dt><dd className="tabular-nums">{o.value} {o.unit}</dd></div>)}</dl> : null}
  </SourceCard>;
}
export function MoldView({ now, fresh }: { now: SmellReading; fresh: SmellReading[] }) {
  const need = 3 - fresh.length, x = need > 0 ? 0 : smellRatio(now, fresh);
  return <SourceCard source="ai" title={need > 0 ? "Not enough fresh readings yet" : x > TUNING.moldLots ? "Smells a lot stronger than fresh" : x > TUNING.moldSome ? "Smells stronger than fresh" : "Smells close to fresh"} from="Mold estimate from the smell sensor">
    {need > 0 ? <p>Save {need} more fresh reading{need === 1 ? "" : "s"} of this same food first.</p> : <><p className="text-2xl font-extrabold tabular-nums">{x.toFixed(1)} times fresh</p><p>{x > TUNING.moldLots ? "Mold is more likely. Don't eat it." : x > TUNING.moldSome ? "Mold is possible. Look closely." : "No strong sign of mold in the smell. That doesn't mean it is safe to eat."}</p></>}
    <p className="text-sm text-soft">The cut-offs (1.5 and 2.1 times) are starting guesses. Your own tests should set them.</p>
  </SourceCard>;
}
