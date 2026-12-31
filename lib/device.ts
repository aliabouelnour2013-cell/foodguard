import type { Scan } from "@/types";

/** Bluetooth ids. They match hardware/foodguard_ble/foodguard_ble.ino. */
export const SERVICE = "7afc0001-9b7d-4e21-b847-9c4f6e0a0001", COMMAND = "7afc0003-9b7d-4e21-b847-9c4f6e0a0001", ANSWER = "7afc0002-9b7d-4e21-b847-9c4f6e0a0001";
export interface Hello { type: "hello"; name: string; version: string; parts: { id: string; ok: boolean }[]; upMin: number; smellHours: number }
export interface Smell { type: "smell"; mode: "idle" | "base" | "sample"; t?: number; len?: number; now: number[]; base?: number[]; sample?: number[]; temp: number; hum: number }
/** Any board can send this, for sensors FoodGuard doesn't know about. */
export interface Values { type: "values"; sensor: string; values: { key: string; value: number; unit?: string }[] }
type Message = Hello | Smell | Values | ({ type: "scan" } & Scan) | { type: "led"; n: number; mv: number; bias: number } | { type: "ok" } | { type: "error"; error: string };
export const PART_NAMES: Record<string, string> = { ir: "Infrared lights and light sensor", as7341: "AS7341 color sensor", bme688: "BME688 smell sensor", as7343: "AS7343 color sensor", sgp41: "SGP41 gas sensor", sht40: "SHT40 temperature and humidity" };

export const canBluetooth = () => typeof navigator !== "undefined" && "bluetooth" in navigator;
export const canUsb = () => typeof navigator !== "undefined" && "serial" in navigator;

/** One open connection to the board. Nothing counts as connected until the board itself says hello. */
export class Board {
  hello: Hello | null = null;
  onPush: (m: Smell | Values) => void = () => {};
  onClose: () => void = () => {};
  private waiting: { want: string; ok: (m: Message) => void; no: (e: Error) => void } | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private text = "";
  private closed = false;
  private constructor(public how: "Bluetooth" | "USB", private send: (line: string) => Promise<void>, private shut: () => Promise<void>) {}

  private feed(chunk: string) {
    this.text += chunk;
    if (this.text.length > 100_000) this.text = "";
    for (let i; (i = this.text.indexOf("\n")) >= 0;) {
      const line = this.text.slice(0, i).trim(); this.text = this.text.slice(i + 1);
      if (!line.startsWith("{")) continue;                       // the board also prints plain text while starting
      let m: Message; try { m = JSON.parse(line) as Message; } catch { continue; }
      const w = this.waiting;
      if (w && (m.type === w.want || m.type === "error")) { this.waiting = null; if (m.type === "error") w.no(new Error(m.error)); else w.ok(m); }
      else if (m.type === "smell" || m.type === "values") this.onPush(m);
    }
  }
  private ask<T extends Message["type"]>(line: string, want: T, ms = 12_000): Promise<Extract<Message, { type: T }>> {
    const job = this.queue.then(() => new Promise<Extract<Message, { type: T }>>((ok, no) => {
      if (this.closed) return no(new Error("The sensor box isn't connected."));
      const timer = setTimeout(() => { this.waiting = null; no(new Error("The sensor box didn't answer. Unplug it, plug it back in and connect again.")); }, ms);
      this.waiting = { want, ok: m => { clearTimeout(timer); ok(m as Extract<Message, { type: T }>); }, no: e => { clearTimeout(timer); no(e); } };
      this.send(line + "\n").catch(() => { clearTimeout(timer); this.waiting = null; no(new Error("The connection dropped. Connect again.")); });
    }));
    this.queue = job.catch(() => {});
    return job;
  }
  private drop = () => { if (this.closed) return; this.closed = true; this.waiting?.no(new Error("The connection dropped. Connect again.")); this.waiting = null; this.onClose(); };
  async close() { const quiet = this.shut; this.drop(); await quiet().catch(() => {}); }

  refresh = async () => (this.hello = await this.ask("hello", "hello"));
  scan = (gain: number) => this.ask(`scan ${gain}`, "scan", 20_000);
  led = (n: number) => this.ask(`led ${n}`, "led");
  smell = () => this.ask("smell", "smell");
  record = (mode: "base" | "sample", seconds: number) => this.ask(`${mode} ${seconds}`, "ok");
  stop = () => this.ask("stop", "ok");

  private async greet(tries: number) {
    for (let i = 0; ; i++) try { this.hello = await this.ask("hello", "hello", 2500); return this; } catch (e) {
      if (i >= tries) { await this.close(); throw new Error("Connected, but it didn't answer like a FoodGuard box. Load the FoodGuard program on the ESP32 first.", { cause: e }); }
    }
  }
  static async bluetooth(): Promise<Board> {
    const dev = await navigator.bluetooth.requestDevice({ filters: [{ services: [SERVICE] }, { namePrefix: "FoodGuard" }], optionalServices: [SERVICE] }), gatt = await dev.gatt!.connect(), svc = await gatt.getPrimaryService(SERVICE);
    const [cmd, ans] = await Promise.all([svc.getCharacteristic(COMMAND), svc.getCharacteristic(ANSWER)]), enc = new TextEncoder(), dec = new TextDecoder();
    const b = new Board("Bluetooth", l => cmd.writeValueWithResponse(enc.encode(l)), async () => gatt.disconnect());
    ans.addEventListener("characteristicvaluechanged", () => b.feed(dec.decode(ans.value!, { stream: true })));
    dev.addEventListener("gattserverdisconnected", b.drop);
    await ans.startNotifications();
    return b.greet(3);
  }
  static async usb(): Promise<Board> {
    const port = await navigator.serial.requestPort(); await port.open({ baudRate: 115200 });
    const w = port.writable!.getWriter(), r = port.readable!.getReader(), enc = new TextEncoder(), dec = new TextDecoder();
    const b = new Board("USB", l => w.write(enc.encode(l)), async () => { await r.cancel().catch(() => {}); r.releaseLock(); w.releaseLock(); await port.close(); });
    void (async () => { try { for (;;) { const { value, done } = await r.read(); if (done) break; b.feed(dec.decode(value, { stream: true })); } } catch { /* unplugged */ } b.drop(); })();
    return b.greet(5);
  }
}
