"use client";
import { Beaker, Download, FolderOpen, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useApp, words } from "@/components/app";
import { Detail } from "@/components/detail";
import { KINDS, TruthPicker } from "@/components/sample";
import { Area, Button, Card, Field, IconBox, Pick, SOURCES, Title, when } from "@/components/ui";
import { toCsv } from "@/lib/csv";
import { download } from "@/lib/download";
import { TARGETS, type Experiment } from "@/types";

const isMold = (e: Experiment) => e.kind === "fresh" || e.kind === "mold";
const checked = (e: Experiment) => (isMold(e) ? e.truth.moldSeen != null : TARGETS.every(t => e.truth.contains?.[t] != null));
function Row({ e, open, onOpen }: { e: Experiment; open: boolean; onOpen: (o: boolean) => void }) {
  const { all, save, remove, say } = useApp(), [edit, setEdit] = useState<Experiment | null>(null);
  const has = [["measured", !!e.measured], ["ai", !!(e.vision || e.photoMatch)], ["database", !!e.product], ["result", checked(e)]] as const, now = edit ?? e;
  const done = async () => { if (!edit) return; try { await save(edit); setEdit(null); say("Saved."); } catch (x) { say(words(x), true); } };
  return <li id={e.id} className="rounded-2xl border border-line bg-paper"><details open={open} onToggle={x => onOpen(x.currentTarget.open)}><summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
    {e.photo ? <img src={e.photo} alt="" loading="lazy" className="size-13 shrink-0 rounded-xl object-cover" /> : <IconBox><Beaker size={20} /></IconBox>}
    <span className="grid min-w-0 flex-1 gap-0.5"><b className="truncate font-head text-lg">{e.food}</b><span className="text-sm text-soft">{when(e.createdAt)}, {KINDS.find(k => k[0] === e.kind)?.[1].toLowerCase()}</span><span className="flex flex-wrap gap-x-3 text-sm">{has.filter(h => h[1]).map(([k]) => <span key={k} className={`font-semibold ${SOURCES[k].text}`}>{SOURCES[k].name}</span>)}{!checked(e) && <span className="text-soft">Result not filled in</span>}</span></span></summary>
    {open && <div className="grid gap-5 border-t border-line p-4">
      <Card className="border-t-4 border-t-result"><h3 className="text-lg font-bold">What was really in it?</h3><TruthPicker id={e.id} truth={now.truth} mold={isMold(e)} onChange={truth => setEdit({ ...now, truth })} /><Field id={`f-${e.id}`} label="Food name" value={now.food} maxLength={100} onChange={x => setEdit({ ...now, food: x.target.value })} /><Area id={`n-${e.id}`} label="Notes" value={now.notes} onChange={notes => setEdit({ ...now, notes })} />
        <div className="flex flex-wrap justify-between gap-2"><Button look="danger" onClick={() => { if (confirm(`Delete "${e.food}"? You can't undo this.`)) remove(e.id).then(() => say("Deleted."), x => say(words(x), true)); }}><Trash2 size={17} aria-hidden />Delete</Button><Button look="main" disabled={!edit || !edit.food.trim()} onClick={() => void done()}>Save changes</Button></div></Card>
      <Detail e={e} all={all} /></div>}
  </details></li>;
}
export default function History() {
  const { all, ready, store } = useApp(), [q, setQ] = useState(""), [kind, setKind] = useState<Experiment["kind"] | "all">("all"), [open, setOpen] = useState("");
  useEffect(() => { const id = location.hash.slice(1); if (id && ready) { setOpen(id); requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "center" })); } }, [ready]);
  const list = useMemo(() => all.filter(e => (kind === "all" || e.kind === kind) && `${e.food} ${e.category ?? ""} ${e.notes} ${e.product?.name ?? ""} ${e.product?.brand ?? ""} ${e.product?.code ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())), [all, q, kind]);
  return <>
    <Title over="Your research records" sub={store.where === "cloud" ? "Saved in your cloud account, so it follows you to any device." : "Saved in this browser on this device."} side={<Button disabled={!list.length} onClick={() => download("foodguard-experiments.csv", "\ufeff" + toCsv(list), "text/csv")}><Download size={18} aria-hidden />Export CSV</Button>}>Experiment History</Title>
    {all.length > 0 && <div className="grid gap-4 sm:grid-cols-[1fr_280px]"><Field id="q" type="search" label="Search" value={q} placeholder="Food, brand, barcode or note" onChange={e => setQ(e.target.value)} /><Pick id="kind" label="Show" value={kind} onChange={setKind} options={[["all", "Everything"], ...KINDS]} /></div>}
    {list.length ? <><p className="text-sm text-soft">{list.length} of {all.length} experiments</p><ul className="-mt-3 grid gap-3">{list.map(e => <Row key={e.id} e={e} open={open === e.id} onOpen={o => setOpen(c => (o ? e.id : c === e.id ? "" : c))} />)}</ul></>
      : <Card className="justify-items-center py-12 text-center"><IconBox><FolderOpen size={22} /></IconBox><h2 className="text-xl font-bold">{!ready ? "Loading" : all.length ? "Nothing matches that" : "No experiments yet"}</h2>{ready && !all.length && <><p className="text-soft">Scan a food, then press Save at the top.</p><Link href="/scan" className="inline-flex min-h-11 items-center rounded-xl bg-brand px-5 font-semibold text-white">Scan a food</Link></>}</Card>}
  </>;
}
