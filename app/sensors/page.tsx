"use client";
import { Bluetooth, Check, Lightbulb, Usb, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useApp, words } from "@/components/app";
import { Button, Card, Note, SourceCard, Title, when } from "@/components/ui";
import { Bars, MatchView, MeasuredView, MoldView } from "@/components/views";
import { matchSensors } from "@/lib/compare";
import { canBluetooth, canUsb, PART_NAMES, type Smell } from "@/lib/device";
import { averageScans, HEAT_C, IR_NM, isClipped, isLeaking, TUNING } from "@/lib/sensors";
import type { Measurement, Scan, SmellReading } from "@/types";

const old = (t?: string) => !t || Date.now() - Date.parse(t) > TUNING.zeroMinutes * 60_000;
export default function Sensors() {
  const { board, hello, live, connect, disconnect, refresh, zero, setZero, draft, change, all, say } = useApp();
  const [can, setCan] = useState<{ ble: boolean; usb: boolean } | null>(null), [busy, setBusy] = useState(""), [scans, setScans] = useState<Scan[]>([]), [smell, setSmell] = useState<Smell | null>(null), [leds, setLeds] = useState<Record<number, number>>({}), [bias, setBias] = useState<number | null>(null), [asked, setAsked] = useState(false);
  useEffect(() => setCan({ ble: canBluetooth(), usb: canUsb() }), []);
  const part = (id: string) => !!hello?.parts.find(p => p.id === id)?.ok, ref = useRef({ draft, all, hello, mode: "idle" }); ref.current = { ...ref.current, draft, all, hello };

  const put = (m: Partial<Measurement>) => { const measured: Measurement = { ...ref.current.draft.measured, device: ref.current.hello?.name ?? "FoodGuard sensor box", ...m }; change({ measured, sensorMatch: measured.light || measured.smell ? matchSensors(measured, ref.current.all) : undefined }); };
  const job = async (name: string, f: () => Promise<void>) => { setBusy(name); try { await f(); } catch (e) { say(words(e), true); } setBusy(""); };
  const warn = (s: Scan) => { if (isLeaking(s)) say("Room light is getting in. Cover the dish with something dark and scan again.", true); else if (isClipped(s)) say("Too bright for the sensor. Move the dish a little lower and redo the white target.", true); };

  const hasSmell = part("bme688");
  useEffect(() => {                                              // the smell sensor runs all the time, so keep asking for its latest numbers
    if (!board || !hasSmell) { setSmell(null); return; }
    let stop = false;
    void (async () => { while (!stop) {
      try {
        const s = await board.smell(); if (stop) return; setSmell(s);
        if (ref.current.mode === "sample" && s.mode === "idle") { if (s.base && s.sample) { put({ smell: reading(s, (await board.refresh()).upMin) }); say("Smell reading added."); } else say("That smell recording didn't finish. Try it again.", true); }
        ref.current.mode = s.mode;
      } catch { /* the next try or the disconnect message covers it */ }
      await new Promise(r => setTimeout(r, 1000));
    } })();
    return () => { stop = true; };
  }, [board, hasSmell]); // eslint-disable-line react-hooks/exhaustive-deps
  const reading = (s: Smell, up: number): SmellReading => ({ base: s.base!, sample: s.sample!, tempC: s.temp, humidity: s.hum, at: new Date().toISOString(), warm: up >= TUNING.warmMinutes });

  const setWhite = () => job("white", async () => { const a = await board!.scan(-1), b = await board!.scan(a.gain ?? 5); setZero({ white: averageScans([b]) }); setScans([]); warn(b); });
  const setEmpty = () => job("empty", async () => { const s = await board!.scan(zero.white?.gain ?? 5); setZero({ ...zero, empty: averageScans([s]) }); setScans([]); warn(s); });
  const scanFood = () => job("food", async () => {
    const s = await board!.scan(zero.white!.gain ?? 5), next = [...scans, s]; warn(s);
    if (next.length < TUNING.scansPerFood) return setScans(next);
    put({ light: { ...averageScans(next), white: zero.white!, empty: zero.empty! } }); setScans([]); say("Light reading added.");
  });
  const zeroed = zero.white && zero.empty && !old(zero.white.at), recording = smell && smell.mode !== "idle", left = recording ? Math.max(0, Math.ceil((smell.len ?? 0) - (smell.t ?? 0))) : 0, others = Object.entries(live.values);
  const fresh = all.filter(e => e.kind === "fresh" && e.food.trim().toLowerCase() === draft.food.trim().toLowerCase()).flatMap(e => e.measured?.smell ?? []);

  return <>
    <Title over="Hardware connection" sub="Connect the ESP32 and run the sensors. Only numbers the box really sends show up here." side={<p className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold ${board ? "bg-tint text-brand" : "bg-[#e9ece9] text-soft"}`}><span aria-hidden className={`size-2 rounded-full ${board ? "bg-[#3aa06f]" : "bg-[#9aa59e]"}`} />{board ? "Connected" : "Not connected"}</p>}>Sensor Dashboard</Title>
    <Card>
      {board ? <><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold">{hello?.name}</h2><p className="text-soft">By {board.how}. On for {Math.floor(hello?.upMin ?? 0)} minutes, program {hello?.version}.{hasSmell && ` Smell sensor burn-in: ${hello!.smellHours >= 48 ? "done" : `${Math.floor(hello!.smellHours)} of 48 hours`}.`}</p></div><div className="flex gap-2"><Button onClick={() => void refresh()}>Check again</Button><Button onClick={() => void disconnect()}>Disconnect</Button></div></div>
        <ul className="grid gap-2 sm:grid-cols-3">{hello?.parts.map(p => <li key={p.id} className="flex items-center gap-2 rounded-xl bg-panel px-3.5 py-3">{p.ok ? <Check size={19} aria-hidden className="shrink-0 text-brand" /> : <X size={19} aria-hidden className="shrink-0 text-bad" />}<span><b className="block text-sm leading-snug">{PART_NAMES[p.id] ?? p.id}</b><span className="text-sm text-soft">{p.ok ? "Answering" : "Not found. Check its cable."}</span></span></li>)}</ul></>
        : <><div><h2 className="text-xl font-bold">Connect the sensor box</h2><p className="text-soft">Plug the ESP32 into power first. It needs the FoodGuard program on it.</p></div>
          {can && !can.ble && !can.usb ? <Note>This browser can&apos;t talk to the box. Use Chrome or Edge on a computer or an Android phone. iPhones don&apos;t allow it, but the rest of the site works there.</Note>
            : <div className="grid gap-2 sm:grid-cols-2"><Button look="main" className="min-h-13 text-lg" disabled={!can?.ble || !!busy} onClick={() => void job("connect", () => connect("bluetooth"))}><Bluetooth size={20} aria-hidden />{busy === "connect" ? "Connecting" : "Connect by Bluetooth"}</Button><Button className="min-h-13 text-lg" disabled={!can?.usb || !!busy} onClick={() => void job("connect", () => connect("usb"))}><Usb size={20} aria-hidden />Connect by USB cable</Button></div>}</>}
    </Card>

    {board && <div className="grid items-start gap-6 md:grid-cols-2">
      {part("ir") && <Card><h2 className="text-xl font-bold">Light test</h2><p className="text-soft">Keep the sensors at the same height every time, with a dark cover over the dish.</p>
        <ol className="grid gap-3">{([["white", "1. White target", "Put the white target under the sensors.", zero.white && !old(zero.white.at) ? `Done ${when(zero.white.at)}` : "", setWhite, true], ["empty", "2. Empty dish", "Take the target out. Put the empty dish in.", zero.empty && zeroed ? `Done ${when(zero.empty.at)}` : "", setEmpty, !!zero.white && !old(zero.white.at)]] as const).map(([k, t, d, ok, go, can]) => <li key={k} className="flex items-center justify-between gap-3"><p><b className="block">{t}</b><span className="text-sm text-soft">{ok || d}</span></p><Button look={ok ? "plain" : "main"} disabled={!!busy || !can} onClick={() => void go()}>{busy === k ? "Reading" : ok ? "Redo" : "Read"}</Button></li>)}
          <li className="flex items-center justify-between gap-3"><p><b className="block">3. Food in the dish</b><span className="text-sm text-soft">{scans.length ? `${scans.length} of ${TUNING.scansPerFood} done. Turn the dish a quarter turn, then scan again.` : `${TUNING.scansPerFood} scans, a quarter turn apart.`}</span></p><Button look="main" disabled={!!busy || !zeroed} onClick={() => void scanFood()}>{busy === "food" ? "Reading" : "Scan"}</Button></li></ol>
      </Card>}
      {hasSmell && <Card><h2 className="text-xl font-bold">Smell test</h2><p className="text-soft">Hold the smell sensor over the jar. Leave the box on for {TUNING.warmMinutes} minutes first.</p>
        {recording ? <div className="grid gap-2" role="status"><p className="flex justify-between font-semibold"><span>{smell.mode === "base" ? "Recording the empty jar" : "Recording the food"}</span><span className="tabular-nums">{left} s left</span></p><div className="h-3 overflow-hidden rounded-full bg-tint"><i className="block h-full bg-brand transition-[width] duration-1000 ease-linear" style={{ width: `${Math.min(100, (100 * (smell.t ?? 0)) / (smell.len || 1))}%` }} /></div><p className="text-sm text-soft">Don&apos;t move it, and keep this page open.</p><Button onClick={() => { ref.current.mode = "idle"; void board.stop().catch(e => say(words(e), true)); }}>Stop</Button></div>
          : <ol className="grid gap-3"><li className="flex items-center justify-between gap-3"><p><b className="block">1. Clean, empty jar</b><span className="text-sm text-soft">{smell?.base ? "Done" : `Takes ${TUNING.emptySeconds} seconds.`}</span></p><Button look={smell?.base ? "plain" : "main"} disabled={!!busy} onClick={() => void job("smell", () => board.record("base", TUNING.emptySeconds).then(() => {}))}>{smell?.base ? "Redo" : "Record"}</Button></li>
            <li className="flex items-center justify-between gap-3"><p><b className="block">2. Food in the jar</b><span className="text-sm text-soft">Takes {TUNING.smellSeconds} seconds.</span></p><Button look="main" disabled={!!busy || !smell?.base} onClick={() => void job("smell", async () => { await board.record("sample", TUNING.smellSeconds); ref.current.mode = "sample"; })}>Record</Button></li></ol>}
        {smell && smell.sample && !recording && !draft.measured?.smell && <Button onClick={() => put({ smell: reading(smell, hello?.upMin ?? 0) })}>Add the last smell reading to this sample</Button>}
      </Card>}
      {hasSmell && smell && smell.now.some(Boolean) && <SourceCard source="measured" title="Live smell sensor" from="Resistance at each heater step. It drops when there is more gas."><Bars title={`${smell.temp.toFixed(1)} °C, ${smell.hum.toFixed(0)}% humidity`} labels={HEAT_C.map(h => `${h} °C`)} values={smell.now.map(x => x / 1000)} unit="kΩ" /></SourceCard>}
      {others.map(([name, v]) => <SourceCard key={name} source="measured" title={PART_NAMES[name] ?? name} from="Live values from the box"><dl className="grid grid-cols-2 gap-3">{v.map(x => <div key={x.key}><dt className="text-sm text-soft">{x.key}</dt><dd className="font-head text-xl font-bold tabular-nums">{x.value} {x.unit}</dd></div>)}</dl><Button onClick={() => put({ other: [...(draft.measured?.other ?? []).filter(o => !v.some(x => `${name} ${x.key}` === o.key)), ...v.map(x => ({ ...x, key: `${name} ${x.key}` }))] })}>Add these to this sample</Button></SourceCard>)}
      {part("ir") && <Card><h2 className="text-xl font-bold">Check the infrared lights</h2><p className="text-soft">Your eyes can&apos;t see them. Put the white target in, then test each one. A working light gives a much bigger number than &quot;all off&quot;.</p><div className="grid grid-cols-2 gap-2">{[0, 1, 2, 3].map(n => <Button key={n} disabled={!!busy} onClick={() => void job("led", async () => { const r = await board.led(n); setLeds(l => ({ ...l, [n]: r.mv })); setBias(r.bias); })}><Lightbulb size={17} aria-hidden />{n ? `${IR_NM[n - 1]} nm` : "All off"}{leds[n] != null && <span className="tabular-nums text-brand">{leds[n]!.toFixed(1)} mV</span>}</Button>)}</div>{bias != null && <p className="text-sm text-soft">Bias point: <b className="tabular-nums text-ink">{bias.toFixed(0)} mV</b>. It should be near 300.</p>}</Card>}
    </div>}

    {draft.measured && <><div className="flex flex-wrap items-end justify-between gap-2"><h2 className="text-2xl font-bold">This sample</h2><Button look="quiet" onClick={() => { if (asked || confirm("Remove the sensor readings from this sample?")) { setAsked(true); change({ measured: undefined, sensorMatch: undefined }); } }}>Remove readings</Button></div>
      <div className="grid items-start gap-6 md:grid-cols-2"><MeasuredView m={draft.measured} />{draft.sensorMatch && draft.kind !== "fresh" && draft.kind !== "mold" && <MatchView m={draft.sensorMatch} />}{draft.kind === "mold" && draft.measured.smell && <MoldView now={draft.measured.smell} fresh={fresh} />}</div></>}
  </>;
}
