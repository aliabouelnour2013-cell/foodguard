"use client";
import { useRef, useState } from "react";
import { TARGETS, type Draft, type Truth } from "@/types";
import { useApp, words } from "./app";
import { Area, Button, Field, Pick, SOURCES } from "./ui";

export const KINDS: [Draft["kind"], string][] = [["test", "Testing a food"], ["teach", "Teaching FoodGuard a food I know"], ["fresh", "Fresh food, to compare mold with later"], ["mold", "Older food, checking for mold"]];
export const hasAnything = (d: Draft) => !!(d.photo || d.vision || d.product || d.measured || d.nutrition || d.recalls);

/** What the food really contained. Only a person fills this in. */
export function TruthPicker({ truth, onChange, mold, id }: { truth: Truth; onChange: (t: Truth) => void; mold?: boolean; id: string }) {
  const row = (label: string, v: boolean | undefined, set: (v: boolean | undefined) => void, k: string) => <fieldset key={k} className="flex flex-wrap items-center justify-between gap-2"><legend className="float-left font-medium">{label}</legend>
    <div className="flex overflow-hidden rounded-xl border border-line">{([["Yes", true], ["No", false], ["Not checked", undefined]] as const).map(([n, x]) => <label key={n} className="min-h-10 border-l border-line px-3.5 py-2 text-sm font-semibold first:border-0 has-checked:bg-ink has-checked:text-paper has-focus-visible:outline-3"><input type="radio" name={`${id}-${k}`} checked={v === x} onChange={() => set(x)} className="sr-only" />{n}</label>)}</div></fieldset>;
  return <div className="grid gap-2.5">{!mold && TARGETS.map(t => row(`Has ${t}?`, truth.contains?.[t], v => onChange({ ...truth, contains: { ...truth.contains, [t]: v } }), t))}{mold && row("Can you see mold?", truth.moldSeen, v => onChange({ ...truth, moldSeen: v }), "mold")}</div>;
}

export function SampleBar() {
  const { draft, change, clear, save, say } = useApp(), dlg = useRef<HTMLDialogElement>(null), [busy, setBusy] = useState(false);
  if (!hasAnything(draft)) return null;
  const parts = [["ai", !!(draft.vision || draft.photoMatch || draft.photoVector), "Photo"], ["database", !!draft.product, "Barcode"], ["measured", !!draft.measured, "Sensors"]] as const, isMold = draft.kind === "fresh" || draft.kind === "mold";
  const teachReady = draft.kind !== "teach" || TARGETS.every(t => draft.truth.contains?.[t] != null);
  const store = async () => {
    setBusy(true);
    try { await save({ ...draft, food: draft.food.trim(), id: crypto.randomUUID(), createdAt: new Date().toISOString() }); dlg.current?.close(); clear(); say("Saved to Experiment History."); } catch (e) { say(words(e), true); }
    setBusy(false);
  };
  return <><div className="sticky top-0 z-30 border-b border-line bg-paper/95 px-4 py-2.5 backdrop-blur sm:px-6"><div className="mx-auto flex max-w-5xl items-center gap-3">
    {draft.photo && <img src={draft.photo} alt="" className="size-10 rounded-lg object-cover" />}
    <div className="min-w-0 flex-1"><p className="truncate font-semibold">{draft.food || "Current sample"}</p><p className="flex gap-3 text-sm">{parts.map(([s, on, n]) => <span key={s} className={on ? `font-semibold ${SOURCES[s].text}` : "text-soft"}>{n}{on ? " ✓" : ""}</span>)}</p></div>
    <Button look="quiet" onClick={() => { if (confirm("Clear this sample? What you haven't saved will be lost.")) clear(); }}>Clear</Button><Button look="main" onClick={() => dlg.current?.showModal()}>Save</Button></div></div>
    <dialog ref={dlg} className="m-auto w-[min(520px,94vw)] rounded-2xl bg-paper p-5 text-ink backdrop:bg-black/50"><form method="dialog" className="grid gap-4" onSubmit={e => { e.preventDefault(); if (draft.food.trim() && teachReady && !busy) void store(); }}>
      <h2 className="text-2xl font-bold">Save this experiment</h2>
      <Field id="save-food" label="Food name" value={draft.food} onChange={e => change({ food: e.target.value })} maxLength={100} required />
      <Pick id="save-kind" label="What are you doing?" value={draft.kind} onChange={kind => change({ kind })} options={KINDS} />
      <div className="grid gap-2"><p className="text-sm text-soft">{isMold ? "Look closely at all sides." : draft.kind === "teach" ? "Fill in all three, so FoodGuard can learn from it. Read the package." : "What was really in it? Leave this for later if you're still testing."}</p><TruthPicker id="save" truth={draft.truth} onChange={truth => change({ truth })} mold={isMold} /></div>
      {draft.kind === "mold" && <Field id="save-days" label="Days since it was opened" type="number" min={0} inputMode="numeric" value={draft.daysOpen ?? ""} onChange={e => change({ daysOpen: e.target.value === "" ? undefined : Number(e.target.value) })} />}
      <Area id="save-notes" label="Notes" value={draft.notes} onChange={notes => change({ notes })} />
      <div className="flex justify-end gap-2"><Button onClick={() => dlg.current?.close()}>Cancel</Button><Button type="submit" look="main" disabled={!draft.food.trim() || !teachReady || busy}>{busy ? "Saving" : "Save"}</Button></div>
    </form></dialog></>;
}
