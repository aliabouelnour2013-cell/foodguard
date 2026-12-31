"use client";
import { Bot, Database, FlaskConical, Radio } from "lucide-react";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";

const cx = (...a: (string | false | undefined)[]) => a.filter(Boolean).join(" ");
export function Button({ look = "plain", className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: "main" | "plain" | "quiet" | "danger" }) {
  return <button type="button" {...p} className={cx("inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 font-semibold transition-colors disabled:opacity-45",
    look === "main" && "bg-brand text-white enabled:hover:bg-deep", look === "plain" && "border border-line bg-paper enabled:hover:bg-panel", look === "quiet" && "px-2 underline underline-offset-4 enabled:hover:text-soft", look === "danger" && "border border-bad text-bad enabled:hover:bg-panel", className)} />;
}
export const Card = ({ children, className }: { children: ReactNode; className?: string }) => <section className={cx("grid content-start gap-4 rounded-2xl border border-line bg-paper p-4 sm:p-5", className)}>{children}</section>;
export function Field({ label, id, hint, className, ...p }: InputHTMLAttributes<HTMLInputElement> & { label: string; id: string; hint?: string }) {
  return <div className={cx("grid gap-1.5", className)}><label htmlFor={id} className="text-sm font-medium">{label}</label><input id={id} autoComplete="off" {...p} className="min-h-11 w-full rounded-xl border border-line bg-paper px-3.5 text-base" />{hint && <p className="text-sm text-soft">{hint}</p>}</div>;
}
export function Area({ label, id, value, onChange, placeholder, rows = 3 }: { label: string; id: string; value: string; onChange: (v: string) => void; placeholder?: string; rows?: number }) {
  return <div className="grid gap-1.5"><label htmlFor={id} className="text-sm font-medium">{label}</label><textarea id={id} rows={rows} value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-base" /></div>;
}
export function Pick<T extends string>({ label, id, value, onChange, options }: { label: string; id: string; value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return <div className="grid gap-1.5"><label htmlFor={id} className="text-sm font-medium">{label}</label><select id={id} value={value} onChange={e => onChange(e.target.value as T)} className="min-h-11 w-full rounded-xl border border-line bg-paper px-3 text-base">{options.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></div>;
}
/** The four kinds of information are never mixed. Each has its own color, icon and name everywhere on the site. */
export const SOURCES = {
  ai: { name: "AI prediction", icon: Bot, text: "text-ai", bar: "bg-ai", edge: "border-t-ai" },
  database: { name: "Food database", icon: Database, text: "text-database", bar: "bg-database", edge: "border-t-database" },
  measured: { name: "Measured by sensors", icon: Radio, text: "text-measured", bar: "bg-measured", edge: "border-t-measured" },
  result: { name: "Checked result", icon: FlaskConical, text: "text-result", bar: "bg-result", edge: "border-t-result" },
} as const;
export type Source = keyof typeof SOURCES;
export function SourceCard({ source, title, from, children }: { source: Source; title: string; from?: ReactNode; children: ReactNode }) {
  const s = SOURCES[source], Icon = s.icon;
  return <section className={cx("grid content-start gap-4 rounded-2xl border border-t-4 border-line bg-paper p-4 sm:p-5", s.edge)} data-source={source}>
    <header className="grid gap-1"><p className={cx("flex items-center gap-1.5 text-sm font-semibold", s.text)}><Icon size={16} aria-hidden /> {s.name}</p><h2 className="text-xl font-bold">{title}</h2>{from && <p className="text-sm text-soft">{from}</p>}</header>{children}</section>;
}
export const Note = ({ children, bad }: { children: ReactNode; bad?: boolean }) => <p role={bad ? "alert" : undefined} className={cx("rounded-xl px-4 py-3", bad ? "border border-bad bg-paper text-bad" : "bg-tint")}>{children}</p>;
/** Small line above a page title, in the style of the original site. */
export const Over = ({ children }: { children: ReactNode }) => <p className="flex items-center gap-2.5 text-xs font-bold tracking-[0.12em] text-[#4f7160] uppercase"><span aria-hidden className="h-0.5 w-4.5 bg-[#75a384]" />{children}</p>;
export const Title = ({ children, sub, over, side }: { children: ReactNode; sub: string; over: string; side?: ReactNode }) => <header className="flex flex-wrap items-end justify-between gap-4"><div className="grid gap-2.5"><Over>{over}</Over><h1 className="text-3xl font-extrabold text-deep sm:text-4xl">{children}</h1><p className="max-w-[62ch] text-soft">{sub}</p></div>{side}</header>;
export const IconBox = ({ children, tone = "green" }: { children: ReactNode; tone?: "green" | "purple" | "gold" | "blue" }) => <span aria-hidden className={cx("grid size-10 shrink-0 place-items-center rounded-xl", { green: "bg-tint text-brand", purple: "bg-[#f0edf9] text-ai", gold: "bg-[#f7f0e2] text-result", blue: "bg-[#e7f0f7] text-database" }[tone])}>{children}</span>;
export const when = (t: string) => new Date(t).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
