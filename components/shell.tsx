"use client";
import { ArrowRight, BarChart3, Camera, Clock3, LayoutDashboard, Radio, ScanBarcode, Settings, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useApp } from "./app";
import { SampleBar } from "./sample";

const PAGES = [["/", "Dashboard", "Home", LayoutDashboard], ["/scan", "Food Scanner", "Food", Camera], ["/barcode", "Barcode Scanner", "Barcode", ScanBarcode], ["/sensors", "Sensor Dashboard", "Sensors", Radio], ["/history", "Experiment History", "History", Clock3], ["/research", "Research and Results", "Results", BarChart3], ["/settings", "Settings", "Settings", Settings]] as const;
const Brand = () => <Link href="/" className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-xl bg-brand text-white"><ShieldCheck size={21} aria-hidden /></span><span className="grid leading-tight"><b className="font-head text-xl font-extrabold tracking-tight text-deep">foodguard</b><span className="text-[11px] font-bold tracking-[0.14em] text-soft">RESEARCH LAB</span></span></Link>;

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname(), { board, hello, user, store, all } = useApp(), here = PAGES.find(p => p[0] === path), [today, setToday] = useState("");
  useEffect(() => setToday(new Date().toLocaleDateString([], { weekday: "short", month: "short", day: "numeric", year: "numeric" })), []);
  return <div className="lg:grid lg:min-h-dvh lg:grid-cols-[256px_minmax(0,1fr)]">
    <aside className="hidden border-r border-line bg-paper lg:block"><div className="sticky top-0 grid h-dvh grid-rows-[auto_1fr_auto] gap-6 overflow-y-auto p-5">
      <Brand />
      <nav aria-label="Pages" className="grid content-start gap-1">{PAGES.map(([href, name, , Icon]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className="flex min-h-11 items-center gap-3 rounded-lg px-2.5 text-[15px] font-medium whitespace-nowrap text-soft hover:bg-panel hover:text-ink aria-[current=page]:bg-tint aria-[current=page]:font-bold aria-[current=page]:text-brand"><Icon size={19} aria-hidden />{name}{href === "/history" && all.length > 0 && <span className="ml-auto rounded-full bg-tint px-2 text-sm font-semibold text-brand">{all.length}</span>}</Link>)}</nav>
      <div className="grid gap-4">
        <div className="grid gap-1.5 rounded-xl border border-line bg-panel p-4"><p className="flex items-center gap-2 text-xs font-bold tracking-[0.08em] text-soft uppercase"><span aria-hidden className={`size-2 rounded-full ${board ? "bg-[#3aa06f]" : "bg-[#b5bfb8]"}`} />Sensor box</p>
          <p className="font-semibold">{board ? hello?.name ?? "Connected" : "Not connected"}</p><p className="text-sm text-soft">{board ? `Connected by ${board.how}.` : "Connect it by Bluetooth or USB."}</p>
          <Link href="/sensors" className="inline-flex min-h-8 items-center gap-1.5 text-sm font-semibold text-brand">Open sensors <ArrowRight size={15} aria-hidden /></Link></div>
        <Link href="/settings" className="flex min-w-0 items-center gap-3 border-t border-line pt-4"><span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-deep text-sm font-bold text-white">FG</span><span className="grid min-w-0 leading-snug"><b className="truncate text-sm">{store.where === "cloud" ? user?.email : "Not signed in"}</b><span className="text-sm text-soft">{store.where === "cloud" ? "Saving to the cloud" : "Saving on this device"}</span></span></Link>
      </div></div></aside>
    <div className="pb-28 lg:pb-10">
      <header className="flex items-center justify-between gap-4 border-b border-line bg-paper px-4 py-3 sm:px-6 lg:px-8"><div className="lg:hidden"><Brand /></div><p className="hidden text-soft lg:block">Workspace <span aria-hidden className="mx-1.5 text-[#b5bfb8]">/</span> <b className="text-ink">{here?.[1]}</b></p><p className="text-sm text-soft">{today}</p></header>
      <SampleBar />
      <main className="mx-auto grid max-w-5xl gap-6 px-4 pt-6 sm:px-6 lg:pt-8">{children}</main>
      <footer className="mx-auto mt-10 max-w-5xl px-4 sm:px-6"><p className="border-t border-line pt-4 text-sm text-soft">FoodGuard is a student science project. It can&apos;t guarantee a food is allergen-free.</p></footer>
    </div>
    <nav aria-label="Pages" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] lg:hidden"><div className="grid grid-cols-7">{PAGES.map(([href, , short, Icon]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className="grid min-h-15 justify-items-center gap-0.5 py-2 text-[11px] font-semibold text-soft aria-[current=page]:text-brand"><span className="rounded-full px-3 py-0.5 in-aria-[current=page]:bg-tint"><Icon size={20} aria-hidden /></span>{short}</Link>)}</div></nav>
  </div>;
}
