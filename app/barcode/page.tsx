"use client";
import { ImageUp, ScanBarcode, Search } from "lucide-react";
import { useRef, useState } from "react";
import { api, useApp, words } from "@/components/app";
import { Camera } from "@/components/camera";
import { Lookups } from "@/components/lookups";
import { Button, Card, Field, Note, Title } from "@/components/ui";
import { ProductView } from "@/components/views";
import { checkCode, expandUpcE, readImageData } from "@/lib/barcode";
import { fit, openFile, pixels, type Source } from "@/lib/image";
import type { Product } from "@/types";

export default function Barcode() {
  const { draft, change, say } = useApp(), file = useRef<HTMLInputElement>(null), [code, setCode] = useState(""), [live, setLive] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [check, setCheck] = useState("");
  const look = async (typed: string) => {
    const c = checkCode(typed) ?? expandUpcE(typed.replace(/\D/g, ""));
    setLive(false); setErr("");
    if (!c) { setErr("That number doesn't look right. Type every digit under the bars, including the small ones at the ends."); return; }
    setCode(c); setBusy(true);
    try { const p = await api<Product>(`/api/product/${c}`); change({ product: p, nutrition: undefined, recalls: undefined, ...(draft.food && draft.food !== draft.product?.name ? {} : { food: p.name }) }); } catch (e) { setErr(words(e)); }
    setBusy(false);
  };
  const read = (s: Source) => readImageData(pixels(fit(s, 1280)));
  const upload = async (f?: File) => { if (!f) return; setErr(""); try { const b = await openFile(f), c = await read(b); b.close(); if (c) await look(c); else setErr("No barcode found in that photo. Get closer, with the bars sharp and flat."); } catch (e) { say(words(e), true); } };
  const p = draft.product, terms = check.split(",").map(t => t.trim().toLowerCase()).filter(t => t.length > 1), text = (p?.ingredientsText ?? "").toLowerCase();
  return <>
    <Title over="Packaged food" sub="Point the camera at the bars, or type the number. The answer comes from Open Food Facts.">Barcode Scanner</Title>
    <Card>
      {live ? <Camera wide onFrame={async v => { try { const c = await read(v); if (!c) return false; navigator.vibrate?.(60); void look(c); return true; } catch (e) { setErr(words(e)); setLive(false); return true; } }} onStop={() => setLive(false)} />
        : <div className="grid gap-2 sm:grid-cols-2"><Button look="main" className="min-h-13 text-lg" onClick={() => { setErr(""); setLive(true); }}><ScanBarcode size={21} aria-hidden />Scan with camera</Button><Button className="min-h-13" onClick={() => file.current?.click()}><ImageUp size={19} aria-hidden />Use a photo</Button></div>}
      <input ref={file} type="file" accept="image/*" className="hidden" aria-label="Upload a barcode photo" onChange={e => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
      <form className="flex flex-wrap items-end gap-2" onSubmit={e => { e.preventDefault(); if (!busy) void look(code); }}><Field className="min-w-52 flex-1" id="code" label="Barcode number" inputMode="numeric" value={code} maxLength={20} placeholder="051500255162" onChange={e => setCode(e.target.value.replace(/[^\d ]/g, ""))} /><Button type="submit" disabled={busy || code.replace(/\D/g, "").length < 8}><Search size={18} aria-hidden />{busy ? "Looking" : "Look up"}</Button></form>
      {err && <Note bad>{err}</Note>}
    </Card>
    {p && <><ProductView p={p} />
      {p.hasIngredientList && <Card><Field id="terms" label="Find other words in the ingredient list" hint="Put a comma between words." value={check} placeholder="soy, egg, sesame" onChange={e => setCheck(e.target.value)} />{terms.length > 0 && <ul className="grid gap-1.5">{terms.map(t => <li key={t}><b>{t}</b>: {text.includes(t) ? "in the list" : "not in this list. That doesn't prove it isn't in the food."}</li>)}</ul>}</Card>}
      <Lookups auto key={p.code} suggest={[p.brand.split(",")[0], p.name].filter(Boolean).join(" ").slice(0, 80)} /></>}
  </>;
}
