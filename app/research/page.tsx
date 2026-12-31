"use client";
import { useEffect, useState } from "react";
import { useApp, words } from "@/components/app";
import { Area, Button, Card, SOURCES, SourceCard, Title } from "@/components/ui";
import { taught } from "@/lib/compare";
import { METHODS, score, type Method, type Score } from "@/lib/score";
import { smellRatio, TUNING } from "@/lib/sensors";
import type { Notes } from "@/lib/store";
import { TARGETS } from "@/types";

const PARTS = [["right", "Right", "bg-[#2b6b52]"], ["unsure", "Not sure", "bg-[#c9d3cc]"], ["wrong", "Wrong", "bg-[#b4532f]"]] as const, sum = (s: Score) => s.right + s.unsure + s.wrong, pct = (n: number, s: Score) => (sum(s) ? `${Math.round((100 * n) / sum(s))}%` : "–");
const ASK: [keyof Notes, string, string][] = [["question", "Question", "What are you trying to find out?"], ["hypothesis", "Hypothesis", "What do you think will happen, and why?"], ["method", "Method", "What will you do, step by step? What stays the same every time?"], ["conclusion", "Conclusion", "What did your results show? What would you change?"]];
export default function Research() {
  const { all, project, saveProject, say } = useApp(), [notes, setNotes] = useState<Notes>(project.notes), [dirty, setDirty] = useState(false);
  useEffect(() => { if (!dirty) setNotes(project.notes); }, [project]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = (Object.keys(METHODS) as Method[]).map(m => ({ m, s: score(all, m) })), used = rows.filter(r => sum(r.s.total)), known = taught(all).length;
  const foods = [...new Set(all.filter(e => e.kind === "mold" && e.measured?.smell).map(e => e.food.trim().toLowerCase()))].map(f => {
    const same = all.filter(e => e.food.trim().toLowerCase() === f && e.measured?.smell), fresh = same.filter(e => e.kind === "fresh").map(e => e.measured!.smell!);
    return { f: same[0]!.food, fresh: fresh.length, runs: same.filter(e => e.kind === "mold").sort((a, b) => (a.daysOpen ?? 0) - (b.daysOpen ?? 0)).map(e => ({ id: e.id, day: e.daysOpen, seen: e.truth.moldSeen, x: fresh.length ? smellRatio(e.measured!.smell!, fresh) : null })) };
  });
  return <>
    <Title over="Project results" sub="The scores are counted from your saved experiments. Only foods where you filled in what was really in them count.">Research and Results</Title>
    <SourceCard source="result" title="How often was each method right?" from={known ? `${known} checked food${known === 1 ? "" : "s"}, 3 ingredients each` : undefined}>
      {used.length ? <><ul aria-hidden className="flex flex-wrap gap-4 text-sm">{PARTS.map(([k, n, c]) => <li key={k} className="flex items-center gap-1.5"><i className={`size-3 rounded-sm ${c}`} />{n}</li>)}</ul>
        <div className="grid gap-5">{used.map(({ m, s }) => <div key={m} className="grid gap-1.5"><p className="flex flex-wrap justify-between gap-2"><b className={SOURCES[METHODS[m].source].text}>{METHODS[m].name}</b><span className="tabular-nums">{pct(s.total.right, s.total)} right, {pct(s.total.unsure, s.total)} not sure, {pct(s.total.wrong, s.total)} wrong</span></p><div aria-hidden className="flex h-5 gap-0.5 overflow-hidden rounded-md">{PARTS.map(([k, , c]) => s.total[k] > 0 && <i key={k} className={c} style={{ flexGrow: s.total[k] }} />)}</div></div>)}</div>
        <div className="overflow-x-auto"><table className="w-full min-w-[290px] text-[15px] text-left"><caption className="pb-2 text-left text-sm text-soft">Right / not sure / wrong, counted for each ingredient</caption><thead><tr className="border-b border-line text-sm text-soft"><th scope="col" className="py-2 font-semibold">Method</th>{TARGETS.map(t => <th scope="col" key={t} className="py-2 font-semibold capitalize">{t}</th>)}</tr></thead><tbody>{used.map(({ m, s }) => <tr key={m} className="border-b border-line"><th scope="row" className="py-2.5 font-semibold">{METHODS[m].name}</th>{TARGETS.map(t => <td key={t} className="tabular-nums">{s[t].right} / {s[t].unsure} / {s[t].wrong}</td>)}</tr>)}</tbody></table></div>
        {known < 10 && <p className="text-sm text-soft">{known} food{known === 1 ? " is" : "s are"} too few to trust a percentage. Aim for 10 or more.</p>}</> : <p>No scores yet. Save a food, then fill in &quot;What was really in it?&quot; in Experiment History.</p>}
    </SourceCard>
    <SourceCard source="measured" title="Mold: smell compared with fresh" from="1.0 means it smells the same as when it was fresh">
      {foods.length ? foods.map(f => <div key={f.f} className="overflow-x-auto"><table className="w-full min-w-[380px] text-left"><caption className="pb-1 text-left font-semibold">{f.f} <span className="font-normal text-soft">({f.fresh} fresh reading{f.fresh === 1 ? "" : "s"})</span></caption><thead><tr className="border-b border-line text-sm text-soft"><th scope="col" className="py-2">Day</th><th scope="col">Times fresh</th><th scope="col">Mold seen</th></tr></thead><tbody>{f.runs.map(r => <tr key={r.id} className="border-b border-line"><td className="py-2">{r.day ?? "–"}</td><td className="tabular-nums">{r.x == null ? "Needs a fresh reading" : <span className="flex items-center gap-3"><span className="w-8">{r.x.toFixed(1)}</span><span aria-hidden className="h-3.5 max-w-60 flex-1"><i className="block h-full rounded-r bg-measured" style={{ width: `${Math.min(100, (r.x / 5) * 100)}%` }} /></span></span>}</td><td>{r.seen == null ? "Not checked" : r.seen ? "Yes" : "No"}</td></tr>)}</tbody></table></div>) : <p>No mold tests yet. Save 3 fresh smell readings of a food, then test the same food again each day.</p>}
      <p className="text-sm text-soft">The site calls it &quot;possible&quot; above {TUNING.moldSome} and &quot;more likely&quot; above {TUNING.moldLots}. Those are guesses until your tests set better ones. Don't touch or sniff moldy food.</p>
    </SourceCard>
    <Card><h2 className="text-xl font-bold">Project notes</h2><p className="text-soft">Write these in your own words. Judges will ask about them.</p>{ASK.map(([k, l, p]) => <Area key={k} id={k} label={l} value={notes[k]} placeholder={p} onChange={v => { setNotes({ ...notes, [k]: v }); setDirty(true); }} />)}<div><Button look="main" disabled={!dirty} onClick={() => saveProject({ ...project, notes }).then(() => { setDirty(false); say("Notes saved."); }, e => say(words(e), true))}>Save notes</Button></div></Card>
    <Card><h2 className="text-xl font-bold">What each part can and can&apos;t do</h2><dl className="grid gap-4 sm:grid-cols-2">{[["Photo AI", "Sees what food it looks like. It can't see hidden ingredients."], ["Infrared light", "Measures how much light a food soaks up at 1200, 1450 and 1650 nm. That changes with water and fat, not with one exact ingredient."], ["Color sensor", "Measures 8 colors of reflected light. Two different foods can have the same color."], ["Smell sensor", "Reacts to many gases at once. A strong smell isn't always mold."], ["Barcode", "Shows what the label says. Volunteers type it in, so check the package."], ["USDA and FDA", "USDA lists typical nutrients. FDA lists recall reports. Neither one tests your food."]].map(([t, d]) => <div key={t}><dt className="font-bold">{t}</dt><dd className="text-soft">{d}</dd></div>)}</dl></Card>
  </>;
}
