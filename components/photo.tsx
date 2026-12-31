"use client";
import { Camera as Cam, Image as Pic, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { fit, openFile, type Source } from "@/lib/image";
import { useApp, words } from "./app";
import { Camera } from "./camera";
import { Button } from "./ui";

/** One photo: take it with the camera or upload it. */
export function PhotoBox({ title, hint, photo, onPhoto, onClear }: { title: string; hint: string; photo?: string; onPhoto: (dataUrl: string) => void; onClear: () => void }) {
  const { say } = useApp(), file = useRef<HTMLInputElement>(null), [live, setLive] = useState(false);
  const take = (s: Source) => { onPhoto(fit(s, 1280).toDataURL("image/jpeg", 0.82)); setLive(false); };
  const upload = async (f?: File) => { if (!f) return; try { const b = await openFile(f); take(b); b.close(); } catch (e) { say(words(e), true); } };
  return <section aria-label={title} className="grid content-start gap-4 rounded-2xl border border-line bg-paper p-4">
    <div><h2 className="text-lg font-bold">{title}</h2><p className="text-sm text-soft">{hint}</p></div>
    {live ? <Camera onShot={take} onStop={() => setLive(false)} /> : photo
      ? <div className="relative"><img src={photo} alt={title} className="aspect-[4/3] w-full rounded-xl bg-panel object-contain" /><button type="button" aria-label={`Remove ${title}`} onClick={onClear} className="absolute top-2 right-2 grid size-10 place-items-center rounded-full bg-paper shadow"><X size={18} aria-hidden /></button></div>
      : <div onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); void upload(e.dataTransfer.files[0]); }} className="grid aspect-[4/3] place-content-center justify-items-center gap-2 rounded-xl border border-dashed border-[#b4cbbb] bg-panel text-soft"><Pic size={30} aria-hidden /><p>No photo yet</p></div>}
    {!live && <div className="grid grid-cols-2 gap-2"><Button look={photo ? "plain" : "main"} onClick={() => setLive(true)}><Cam size={18} aria-hidden />{photo ? "Retake" : "Camera"}</Button><Button onClick={() => file.current?.click()}><Upload size={18} aria-hidden />Upload</Button></div>}
    <input ref={file} type="file" accept="image/*" className="hidden" aria-label={`Upload ${title}`} onChange={e => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
  </section>;
}
