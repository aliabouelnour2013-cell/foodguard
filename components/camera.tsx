"use client";
import { useEffect, useRef, useState } from "react";
import { Button, Note } from "./ui";

/** Live camera. With `onFrame` it keeps reading frames (barcodes). With `onShot` it shows a shutter button. */
export function Camera({ onShot, onFrame, onStop, wide }: { onShot?: (v: HTMLVideoElement) => void; onFrame?: (v: HTMLVideoElement) => Promise<boolean>; onStop: () => void; wide?: boolean }) {
  const video = useRef<HTMLVideoElement>(null), [err, setErr] = useState(""), [on, setOn] = useState(false), frame = useRef(onFrame); frame.current = onFrame;
  useEffect(() => {
    let stream: MediaStream | null = null, stop = false;
    void (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error();
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
        if (stop) return stream.getTracks().forEach(t => t.stop());
        const v = video.current!; v.srcObject = stream; await v.play(); setOn(true);
        while (!stop && frame.current) { if (v.videoWidth && await frame.current(v)) break; await new Promise(r => setTimeout(r, 140)); }
      } catch (e) { if (!stop) setErr(e instanceof DOMException && e.name === "NotAllowedError" ? "The camera is blocked. Allow it in your browser's site settings, or upload a photo." : "No camera found here. Upload a photo instead."); }
    })();
    return () => { stop = true; stream?.getTracks().forEach(t => t.stop()); };
  }, []);
  if (err) return <div className="grid gap-3"><Note bad>{err}</Note><Button onClick={onStop}>Close</Button></div>;
  return <div className="grid gap-3"><div className={`relative overflow-hidden rounded-2xl bg-black ${wide ? "aspect-[4/3]" : "aspect-square"}`}><video ref={video} playsInline muted className="size-full object-cover" aria-label="Live camera" />
    {wide && on && <div aria-hidden className="absolute inset-x-[8%] inset-y-[22%] rounded-xl border-2 border-white/80"><i className="sweep absolute inset-x-3 h-0.5 bg-[#8fe0b4]" /></div>}</div>
    <div className="flex gap-2">{onShot && <Button look="main" className="flex-1" disabled={!on} onClick={() => onShot(video.current!)}>Take photo</Button>}<Button className={onShot ? "" : "flex-1"} onClick={onStop}>Stop camera</Button></div></div>;
}
