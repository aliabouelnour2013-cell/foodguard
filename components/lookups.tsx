"use client";
import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { NutritionResult, RecallResult } from "@/types";
import { api, useApp, words } from "./app";
import { Button, Card, Field, Note } from "./ui";
import { NutritionView, RecallsView } from "./views";

/** USDA and FDA search for the current sample. `suggest` fills the box in, and the user can change it. */
export function Lookups({ suggest, auto }: { suggest: string; auto?: boolean }) {
  const { draft, change } = useApp(), [typed, setTyped] = useState<string | null>(null), [busy, setBusy] = useState(false), [errs, setErrs] = useState<string[]>([]);
  const q = typed ?? suggest;
  const go = async () => {
    setBusy(true); setErrs([]);
    const u = `?q=${encodeURIComponent(q.trim())}`, [n, r] = await Promise.allSettled([api<NutritionResult>(`/api/nutrition${u}`), api<RecallResult>(`/api/recalls${u}`)]);
    change({ ...(n.status === "fulfilled" ? { nutrition: n.value } : {}), ...(r.status === "fulfilled" ? { recalls: r.value } : {}) });
    setErrs([n, r].flatMap(x => (x.status === "rejected" ? [words(x.reason)] : []))); setBusy(false);
  };
  const ran = useRef(false);
  useEffect(() => { if (auto && !ran.current && !draft.nutrition && !draft.recalls && suggest.length > 1) { ran.current = true; void go(); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <><Card><h2 className="text-lg font-bold">Look it up in USDA and FDA records</h2><form className="flex flex-wrap items-end gap-2" onSubmit={e => { e.preventDefault(); if (q.trim().length > 1 && !busy) void go(); }}><Field className="min-w-52 flex-1" id="lookup" label="Food or brand" value={q} maxLength={80} onChange={e => setTyped(e.target.value)} placeholder="peanut butter" /><Button type="submit" look="main" disabled={q.trim().length < 2 || busy}><Search size={18} aria-hidden />{busy ? "Looking" : "Look up"}</Button></form>{errs.map(e => <Note bad key={e}>{e}</Note>)}</Card>
    {(draft.nutrition || draft.recalls) && <div className="grid items-start gap-6 md:grid-cols-2">{draft.nutrition && <NutritionView n={draft.nutrition} />}{draft.recalls && <RecallsView r={draft.recalls} />}</div>}</>;
}
