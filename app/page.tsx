"use client";
import { ArrowRight, Beaker, Camera, Microscope, Radio, ScanBarcode } from "lucide-react";
import Link from "next/link";
import { useApp } from "@/components/app";
import { Card, IconBox, Over, SOURCES, when } from "@/components/ui";
import { taught } from "@/lib/compare";

const START = [["/scan", "Scan a food", "Take a photo. AI says what it could be.", Camera, "purple"], ["/barcode", "Scan a barcode", "Get the ingredients and allergens on record.", ScanBarcode, "blue"], ["/sensors", "Measure with sensors", "Connect the ESP32 and read light and smell.", Radio, "green"]] as const;
const MEANS = { ai: "A guess from a photo or a pattern. It can be wrong.", database: "What a label or a government record says.", measured: "Real numbers from the sensor box.", result: "What you checked yourself." };
export default function Dashboard() {
  const { all, ready, board } = useApp();
  const n = [["Experiments", all.length], ["Foods taught", taught(all).length], ["Barcodes saved", all.filter(e => e.product).length], ["Sensor readings", all.filter(e => e.measured).length]] as const;
  return <>
    <section className="relative grid overflow-hidden rounded-[18px] bg-[#e9f2eb] p-6 sm:p-9 md:grid-cols-[1.4fr_1fr] md:items-center">
      <div className="grid justify-items-start gap-4"><Over>Food analysis workspace</Over><h1 className="text-4xl leading-[1.08] font-extrabold text-deep sm:text-5xl">Look closer.<br /><span className="text-brand">Learn what&apos;s inside.</span></h1><p className="max-w-[46ch] text-[#44584d]">Photograph a food, scan its barcode, measure it with sensors, and keep it all in one experiment.</p>
        <Link href="/scan" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-brand px-5 font-semibold text-white hover:bg-deep">Start an experiment <ArrowRight size={18} aria-hidden /></Link></div>
      <div aria-hidden className="relative mx-auto hidden size-56 md:block"><span className="absolute inset-0 rounded-full border border-[#b9d3c1]" /><span className="absolute inset-7 rounded-full bg-[#d5e7da]" /><span className="absolute inset-13 grid place-items-center rounded-full bg-white text-brand shadow-[0_12px_30px_#2b6b5226]"><Microscope size={52} strokeWidth={1.5} /></span><i className="absolute top-5 left-8 size-3 rounded-full bg-[#8171b9]" /><i className="absolute right-1 bottom-16 size-4 rounded-full bg-[#bd9455]" /><i className="absolute bottom-3 left-14 size-2.5 rounded-full bg-brand" /></div>
    </section>
    <section aria-label="Start" className="grid gap-4 md:grid-cols-3">{START.map(([href, t, d, Icon, tone]) => <Link key={href} href={href} className="flex items-start gap-4 rounded-2xl border border-line bg-paper p-5 hover:border-brand md:grid"><IconBox tone={tone}><Icon size={21} /></IconBox><span className="grid gap-1"><b className="font-head text-lg">{t}</b><span className="text-soft">{href === "/sensors" && board ? "Connected and ready." : d}</span></span></Link>)}</section>
    <dl className="grid grid-cols-2 overflow-hidden rounded-2xl border border-line bg-paper md:grid-cols-4">{n.map(([k, v], i) => <div key={k} className={`grid gap-0.5 p-4 sm:p-5 ${i % 2 ? "border-l border-line" : ""} ${i > 1 ? "border-t border-line md:border-t-0" : ""} ${i === 2 ? "md:border-l" : ""}`}><dt className="text-sm text-soft">{k}</dt><dd className="font-head text-3xl font-extrabold tabular-nums">{ready ? v : "–"}</dd></div>)}</dl>
    <div className="grid items-start gap-6 md:grid-cols-2">
      <Card><div className="flex items-center justify-between"><h2 className="text-xl font-bold">Latest experiments</h2>{all.length > 0 && <Link href="/history" className="font-semibold text-brand underline underline-offset-4">See all</Link>}</div>
        {all.length ? <ul className="grid gap-1">{all.slice(0, 5).map(e => <li key={e.id}><Link href={`/history#${e.id}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-panel">{e.photo ? <img src={e.photo} alt="" className="size-11 rounded-lg object-cover" /> : <IconBox><Beaker size={19} /></IconBox>}<span className="grid min-w-0"><b className="truncate">{e.food}</b><span className="text-sm text-soft">{when(e.createdAt)}</span></span></Link></li>)}</ul> : <p className="text-soft">{ready ? "Nothing saved yet. Scan a food, then press Save at the top." : "Loading"}</p>}</Card>
      <Card><h2 className="text-xl font-bold">Where each answer comes from</h2><ul className="grid gap-3.5">{(["measured", "ai", "database", "result"] as const).map(k => { const s = SOURCES[k], Icon = s.icon; return <li key={k} className="flex gap-3"><Icon size={20} aria-hidden className={`mt-0.5 shrink-0 ${s.text}`} /><p><b className={s.text}>{s.name}.</b> {MEANS[k]}</p></li>; })}</ul></Card>
    </div>
  </>;
}
