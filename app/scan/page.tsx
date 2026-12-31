"use client";
import { Sparkles } from "lucide-react";
import { useState } from "react";
import { api, useApp, words } from "@/components/app";
import { Lookups } from "@/components/lookups";
import { PhotoBox } from "@/components/photo";
import { Area, Button, Card, Field, Note, Pick, Title } from "@/components/ui";
import { MatchView, VisionView } from "@/components/views";
import { matchPhoto } from "@/lib/compare";
import { pixels, square } from "@/lib/image";
import { NET_SIZE, photoVector } from "@/lib/photo-ai";
import type { VisionResult } from "@/types";

const CATS = ["Prepared food", "Packaged food", "Baked food", "Fruit or vegetable", "Dairy product", "Meat or seafood", "Other"].map(c => [c, c] as [string, string]);
export default function Scan() {
  const { draft, change, all, status } = useApp(), [busy, setBusy] = useState(false), [errs, setErrs] = useState<string[]>([]);
  const identify = async () => {
    const photo = draft.photo; if (!photo) return;
    setBusy(true); setErrs([]);
    const blob = await (await fetch(photo)).blob();
    const mine = async () => { const b = await createImageBitmap(blob), v = await photoVector(pixels(square(b, NET_SIZE)).data); b.close(); change({ photoVector: v, photoMatch: matchPhoto(v, all) }); };
    const vision = async () => { const v = await api<VisionResult>("/api/vision", { method: "POST", headers: { "content-type": "image/jpeg" }, body: blob }); change({ vision: v, ...(draft.food || !v.foods[0] ? {} : { food: v.foods[0].name }) }); };
    const r = await Promise.allSettled([...(status?.vision === false ? [] : [vision()]), mine()]);
    setErrs(r.flatMap(x => (x.status === "rejected" ? [words(x.reason)] : []))); setBusy(false);
  };
  return <>
    <Title over="Sample photos" sub="Take a photo or upload one. The AI suggests what the food is and what is probably in it.">Food Scanner</Title>
    <div className="grid gap-4 md:grid-cols-2">
      <PhotoBox title="Food as purchased" hint="The whole food, filling the picture. This is the one the AI looks at." photo={draft.photo} onPhoto={photo => { change({ photo, vision: undefined, photoMatch: undefined, photoVector: undefined }); setErrs([]); }} onClear={() => change({ photo: undefined, vision: undefined, photoMatch: undefined, photoVector: undefined })} />
      <PhotoBox title="Prepared test sample" hint="The piece you put in the dish. Optional." photo={draft.samplePhoto} onPhoto={samplePhoto => change({ samplePhoto })} onClear={() => change({ samplePhoto: undefined })} />
    </div>
    {draft.photo && <div className="grid gap-2"><Button look="main" className="min-h-13 text-lg" disabled={busy} onClick={() => void identify()}><Sparkles size={20} aria-hidden />{busy ? "Looking at the photo" : draft.vision || draft.photoMatch ? "Identify again" : "Identify this food"}</Button><p className="text-sm text-soft">{status?.vision === false ? "The big photo AI isn't set up yet (see Settings). For now, only the AI you teach yourself will look at it." : "This sends the food photo to an outside AI service. Keep faces out of the picture."}</p></div>}
    {errs.map(e => <Note bad key={e}>{e}</Note>)}
    {(draft.vision || draft.photoMatch) && <div className="grid items-start gap-6 md:grid-cols-2">{draft.vision && <VisionView v={draft.vision} />}{draft.photoMatch && <MatchView m={draft.photoMatch} />}</div>}
    <Card><h2 className="text-lg font-bold">Sample details</h2><div className="grid gap-4 sm:grid-cols-2"><Field id="food" label="Food name" value={draft.food} maxLength={100} placeholder="Peanut butter sandwich" onChange={e => change({ food: e.target.value })} /><Pick id="category" label="Food category" value={draft.category ?? "Prepared food"} onChange={category => change({ category })} options={CATS} /></div><Area id="notes" label="Notes" value={draft.notes} onChange={notes => change({ notes })} placeholder="Where it came from, how it was prepared, how much you used" /></Card>
    <Lookups key={draft.food} suggest={draft.food} />
  </>;
}
