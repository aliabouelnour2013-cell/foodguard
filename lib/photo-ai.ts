/**
 * FoodGuard's own photo AI. It runs in the browser, so photos never leave the device.
 * MobileNet v1 (a small neural network Google trained on everyday photos) turns a picture into 512 numbers.
 * Foods are then recognised by comparing those numbers with the ones this user saved.
 * Weights: github.com/fchollet/deep-learning-models (Apache License 2.0), shrunk to 8-bit numbers.
 */
const CHANNELS = [32, 64, 64, 128, 128, 256, 256, 256, 256, 256, 256, 512, 512], STRIDES = [1, 2, 1, 2, 1, 2, 1, 1, 1, 1, 1, 2, 1];
export const NET_SIZE = 224;
interface Layer { w: Float32Array; b: Float32Array; n: number }

export function parseNet(buf: ArrayBuffer): Layer[] {
  let p = 0; const layers: Layer[] = [];
  const take = (count: number, n: number) => {
    const s = new Float32Array(buf, p, n), b = new Float32Array(buf, p + 4 * n, n), q = new Int8Array(buf, p + 8 * n, count), w = new Float32Array(count);
    for (let i = 0; i < count; i++) w[i] = q[i]! * s[i % n]!;
    p += 8 * n + count; p += (4 - (p % 4)) % 4; layers.push({ w, b, n });
  };
  take(3 * 3 * 3 * 16, 16);
  let ch = 16;
  for (const n of CHANNELS) { take(9 * ch, ch); take(ch * n, n); ch = n; }
  if (p !== buf.byteLength) throw new Error("The photo AI file is damaged. Reload the page.");
  return layers;
}
const relu6 = (a: Float32Array) => { for (let i = 0; i < a.length; i++) { const v = a[i]!; a[i] = v < 0 ? 0 : v > 6 ? 6 : v; } return a; };

export async function runNet(layers: Layer[], rgba: Uint8ClampedArray | Uint8Array, pause: () => Promise<void> = async () => {}): Promise<Float32Array> {
  let S = NET_SIZE, ch = 3, x: Float32Array = new Float32Array(S * S * 3), L = 0;
  for (let i = 0, j = 0; i < rgba.length; i += 4) { x[j++] = rgba[i]! / 127.5 - 1; x[j++] = rgba[i + 1]! / 127.5 - 1; x[j++] = rgba[i + 2]! / 127.5 - 1; }
  { // first layer: 3x3, stride 2
    const { w, b, n } = layers[L++]!, T = S / 2, y = new Float32Array(T * T * n);
    for (let r = 0; r < T; r++) for (let c = 0; c < T; c++) {
      const o = (r * T + c) * n; for (let k = 0; k < n; k++) y[o + k] = b[k]!;
      for (let kr = 0; kr < 3; kr++) for (let kc = 0; kc < 3; kc++) {
        const R = r * 2 + kr, C = c * 2 + kc; if (R >= S || C >= S) continue;
        for (let d = 0; d < 3; d++) { const v = x[(R * S + C) * 3 + d]!, q = ((kr * 3 + kc) * 3 + d) * n; for (let k = 0; k < n; k++) y[o + k]! += v * w[q + k]!; }
      }
    }
    x = relu6(y); S = T; ch = n;
  }
  for (const st of STRIDES) {
    { // each channel on its own, 3x3
      const { w, b } = layers[L++]!, T = S / st, y = new Float32Array(T * T * ch), pad = st === 1 ? 1 : 0;
      for (let r = 0; r < T; r++) for (let c = 0; c < T; c++) {
        const o = (r * T + c) * ch; for (let k = 0; k < ch; k++) y[o + k] = b[k]!;
        for (let kr = 0; kr < 3; kr++) { const R = r * st + kr - pad; if (R < 0 || R >= S) continue;
          for (let kc = 0; kc < 3; kc++) { const C = c * st + kc - pad; if (C < 0 || C >= S) continue; const i = (R * S + C) * ch, q = (kr * 3 + kc) * ch; for (let k = 0; k < ch; k++) y[o + k]! += x[i + k]! * w[q + k]!; } }
      }
      x = relu6(y); S = T;
    }
    { // mix the channels, 1x1
      const { w, b, n } = layers[L++]!, y = new Float32Array(S * S * n);
      for (let i = 0; i < S * S; i++) {
        const o = i * n, a = i * ch; for (let k = 0; k < n; k++) y[o + k] = b[k]!;
        for (let d = 0; d < ch; d++) { const v = x[a + d]!; if (v === 0) continue; const q = d * n; for (let k = 0; k < n; k++) y[o + k]! += v * w[q + k]!; }
      }
      x = relu6(y); ch = n;
    }
    await pause();
  }
  const out = new Float32Array(ch); for (let i = 0; i < x.length; i++) out[i % ch]! += x[i]!;
  let len = 0; for (const v of out) len += v * v; len = Math.sqrt(len) || 1;
  return out.map(v => v / len);
}

let net: Promise<Layer[]> | null = null;
export async function photoVector(rgba: Uint8ClampedArray): Promise<string> {
  net ??= fetch("/models/foodnet.bin").then(r => { if (!r.ok) throw new Error(); return r.arrayBuffer(); }).then(parseNet)
    .catch(e => { net = null; throw e instanceof Error && e.message ? e : new Error("The photo AI didn't load. Check your internet and try again."); });
  return pack(await runNet(await net, rgba, () => new Promise(r => setTimeout(r))));
}
export function pack(v: Float32Array): string {
  const m = Math.max(...v.map(Math.abs)) || 1; let t = "";
  for (const x of v) t += String.fromCharCode(Math.round((x / m) * 127) + 128);
  return btoa(t);
}
export function unpack(t: string): Float32Array {
  const a = Float32Array.from(atob(t), c => c.charCodeAt(0) - 128), len = Math.sqrt(a.reduce((s, x) => s + x * x, 0)) || 1;
  return a.map(x => x / len);
}
